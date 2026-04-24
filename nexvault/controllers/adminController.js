'use strict';

const db = require('../config/database');
const { creditBalance } = require('../services/balanceService');
const notif = require('../services/notificationService');
const audit = require('../services/auditService');
const authService = require('../services/authService');

const MAX_ADMINS = 3;

// ── Dashboard ─────────────────────────────────────────────────
const showDashboard = async (req, res, next) => {
  try {
    const [userCount, depositPending, withdrawPending, tradeCount, recentAudit] = await Promise.all([
      db.query(`SELECT COUNT(*) AS cnt FROM users WHERE role='user'`),
      db.query(`SELECT COUNT(*) AS cnt FROM deposits WHERE status='pending'`),
      db.query(`SELECT COUNT(*) AS cnt FROM withdrawals WHERE status='pending'`),
      db.query(`SELECT COUNT(*) AS cnt FROM trades`),
      db.query(`SELECT al.*, u.email as actor_email FROM audit_logs al LEFT JOIN users u ON al.actor_id=u.id ORDER BY al.created_at DESC LIMIT 10`),
    ]);

    const { rows: [totals] } = await db.query(
      `SELECT COALESCE(SUM(amount) FILTER (WHERE status='approved'), 0) AS total_deposited,
              COALESCE(SUM(amount) FILTER (WHERE status='approved'), 0) AS total_withdrawn
       FROM deposits`
    );

    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      stats: {
        users: parseInt(userCount.rows[0].cnt),
        depositsPending: parseInt(depositPending.rows[0].cnt),
        withdrawalsPending: parseInt(withdrawPending.rows[0].cnt),
        trades: parseInt(tradeCount.rows[0].cnt),
        totalDeposited: totals.total_deposited,
      },
      recentAudit: recentAudit.rows,
    });
  } catch (err) { next(err); }
};

// ── Users ─────────────────────────────────────────────────────
const showUsers = async (req, res, next) => {
  try {
    const { search = '', role = '', status = '', page = 1 } = req.query;
    const limit = 20; const offset = (parseInt(page) - 1) * limit;
    const params = []; let where = 'WHERE 1=1';
    if (search) { params.push(`%${search}%`); where += ` AND (email ILIKE $${params.length} OR username ILIKE $${params.length})`; }
    if (role) { params.push(role); where += ` AND role=$${params.length}`; }
    if (status) { params.push(status); where += ` AND status=$${params.length}`; }
    params.push(limit, offset);
    const { rows: users } = await db.query(
      `SELECT u.*, b.available FROM users u LEFT JOIN balances b ON u.id=b.user_id ${where} ORDER BY u.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const { rows: [{ cnt }] } = await db.query(`SELECT COUNT(*) AS cnt FROM users ${where}`, params.slice(0, -2));
    res.render('admin/users', { title: 'Manage Users', users, total: parseInt(cnt), page: parseInt(page), limit, search, role, status, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const updateUserStatus = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { status } = req.body;
    const allowed = ['active', 'suspended', 'pending_verification'];
    if (!allowed.includes(status)) return res.status(400).json({ success: false, error: 'Invalid status' });

    const { rows: [user] } = await db.query(
      `UPDATE users SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *`, [status, userId]
    );
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: `ADMIN_USER_STATUS_${status.toUpperCase()}`, entityType: 'user', entityId: userId, ip: req.ip });
    res.json({ success: true, user });
  } catch (err) { next(err); }
};

const updateUserRole = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ success: false, error: 'Invalid role' });

    if (role === 'admin') {
      const adminCount = await authService.countAdmins();
      if (adminCount >= MAX_ADMINS) {
        return res.status(400).json({ success: false, error: `Maximum ${MAX_ADMINS} admin accounts allowed` });
      }
    }

    const { rows: [user] } = await db.query(
      `UPDATE users SET role=$1, updated_at=NOW() WHERE id=$2 RETURNING *`, [role, userId]
    );
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: 'ADMIN_USER_ROLE_UPDATE', entityType: 'user', entityId: userId, after: { role }, ip: req.ip });
    res.json({ success: true, user });
  } catch (err) {
    if (err.message?.includes('Maximum of 3 admin')) return res.status(400).json({ success: false, error: err.message });
    next(err);
  }
};

// ── Deposits ──────────────────────────────────────────────────
const showDeposits = async (req, res, next) => {
  try {
    const { status = 'pending', page = 1 } = req.query;
    const limit = 20; const offset = (parseInt(page) - 1) * limit;
    const { rows: deposits } = await db.query(
      `SELECT d.*, u.email, u.username FROM deposits d JOIN users u ON d.user_id=u.id WHERE d.status=$1 ORDER BY d.created_at DESC LIMIT $2 OFFSET $3`,
      [status, limit, offset]
    );
    const { rows: [{ cnt }] } = await db.query(`SELECT COUNT(*) AS cnt FROM deposits WHERE status=$1`, [status]);
    res.render('admin/deposits', { title: 'Manage Deposits', deposits, status, total: parseInt(cnt), page: parseInt(page), limit, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const approveDeposit = async (req, res, next) => {
  try {
    const { depositId } = req.params;
    const { note = '' } = req.body;
    const adminId = req.session.user.id;

    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const { rows: [deposit] } = await client.query(
        `UPDATE deposits SET status='approved', admin_note=$1, reviewed_by=$2, reviewed_at=NOW(), updated_at=NOW()
         WHERE id=$3 AND status='pending' RETURNING *`, [note, adminId, depositId]
      );
      if (!deposit) throw new Error('Deposit not found or already processed');

      await creditBalance(client, deposit.user_id, parseFloat(deposit.amount));
      await client.query('COMMIT');

      await notif.create({ userId: deposit.user_id, type: 'deposit', title: 'Deposit Approved', message: `$${parseFloat(deposit.amount).toFixed(2)} has been credited to your account.`, link: '/wallet' });
      await audit.log({ actorId: adminId, actorEmail: req.session.user.email, action: 'ADMIN_DEPOSIT_APPROVE', entityType: 'deposit', entityId: depositId, after: { amount: deposit.amount }, ip: req.ip });
    } catch (err2) { await client.query('ROLLBACK'); throw err2; } finally { client.release(); }

    req.session.flash = { success: 'Deposit approved and balance credited.' };
    res.redirect('/admin/deposits');
  } catch (err) { next(err); }
};

const rejectDeposit = async (req, res, next) => {
  try {
    const { depositId } = req.params;
    const { note = '' } = req.body;
    await db.query(
      `UPDATE deposits SET status='rejected', admin_note=$1, reviewed_by=$2, reviewed_at=NOW(), updated_at=NOW() WHERE id=$3 AND status='pending'`,
      [note, req.session.user.id, depositId]
    );
    const { rows: [dep] } = await db.query(`SELECT user_id, amount FROM deposits WHERE id=$1`, [depositId]);
    if (dep) {
      await notif.create({ userId: dep.user_id, type: 'deposit', title: 'Deposit Rejected', message: `Your deposit of $${parseFloat(dep.amount).toFixed(2)} was rejected. ${note}`, link: '/wallet' });
    }
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: 'ADMIN_DEPOSIT_REJECT', entityType: 'deposit', entityId: depositId, ip: req.ip });
    req.session.flash = { success: 'Deposit rejected.' };
    res.redirect('/admin/deposits');
  } catch (err) { next(err); }
};

// ── Withdrawals ───────────────────────────────────────────────
const showWithdrawals = async (req, res, next) => {
  try {
    const { status = 'pending', page = 1 } = req.query;
    const limit = 20; const offset = (parseInt(page) - 1) * limit;
    const { rows: withdrawals } = await db.query(
      `SELECT w.*, u.email, u.username FROM withdrawals w JOIN users u ON w.user_id=u.id WHERE w.status=$1 ORDER BY w.created_at DESC LIMIT $2 OFFSET $3`,
      [status, limit, offset]
    );
    const { rows: [{ cnt }] } = await db.query(`SELECT COUNT(*) AS cnt FROM withdrawals WHERE status=$1`, [status]);
    res.render('admin/withdrawals', { title: 'Manage Withdrawals', withdrawals, status, total: parseInt(cnt), page: parseInt(page), limit, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const approveWithdrawal = async (req, res, next) => {
  try {
    const { withdrawalId } = req.params;
    const { note = '' } = req.body;
    const { rows: [w] } = await db.query(
      `UPDATE withdrawals SET status='approved', admin_note=$1, reviewed_by=$2, reviewed_at=NOW(), updated_at=NOW()
       WHERE id=$3 AND status='pending' RETURNING *`, [note, req.session.user.id, withdrawalId]
    );
    if (w) await notif.create({ userId: w.user_id, type: 'withdrawal', title: 'Withdrawal Approved', message: `Your withdrawal of $${parseFloat(w.amount).toFixed(2)} has been processed.`, link: '/wallet' });
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: 'ADMIN_WITHDRAWAL_APPROVE', entityType: 'withdrawal', entityId: withdrawalId, ip: req.ip });
    req.session.flash = { success: 'Withdrawal approved.' };
    res.redirect('/admin/withdrawals');
  } catch (err) { next(err); }
};

const rejectWithdrawal = async (req, res, next) => {
  try {
    const { withdrawalId } = req.params;
    const { note = '' } = req.body;
    const { rows: [w] } = await db.query(
      `UPDATE withdrawals SET status='rejected', admin_note=$1, reviewed_by=$2, reviewed_at=NOW(), updated_at=NOW()
       WHERE id=$3 AND status='pending' RETURNING *`, [note, req.session.user.id, withdrawalId]
    );
    if (w) {
      // Refund the held balance
      await db.query(`UPDATE balances SET available=available+$1, updated_at=NOW() WHERE user_id=$2`, [w.amount, w.user_id]);
      await notif.create({ userId: w.user_id, type: 'withdrawal', title: 'Withdrawal Rejected', message: `Your withdrawal of $${parseFloat(w.amount).toFixed(2)} was rejected and funds returned. ${note}`, link: '/wallet' });
    }
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: 'ADMIN_WITHDRAWAL_REJECT', entityType: 'withdrawal', entityId: withdrawalId, ip: req.ip });
    req.session.flash = { success: 'Withdrawal rejected and funds returned.' };
    res.redirect('/admin/withdrawals');
  } catch (err) { next(err); }
};

// ── Global settings ───────────────────────────────────────────
const showSettings = async (req, res, next) => {
  try {
    const { rows: settings } = await db.query(`SELECT * FROM global_settings ORDER BY key`);
    res.render('admin/settings', { title: 'Global Settings', settings, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const updateSetting = async (req, res, next) => {
  try {
    const { key, value } = req.body;
    await db.query(
      `UPDATE global_settings SET value=$1, updated_by=$2, updated_at=NOW() WHERE key=$3`,
      [value, req.session.user.id, key]
    );
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: 'ADMIN_SETTING_UPDATE', entityType: 'setting', entityId: key, after: { key, value }, ip: req.ip });
    req.session.flash = { success: `Setting "${key}" updated.` };
    res.redirect('/admin/settings');
  } catch (err) { next(err); }
};

// ── Audit logs ────────────────────────────────────────────────
const showAuditLogs = async (req, res, next) => {
  try {
    const { page = 1, action = '' } = req.query;
    const limit = 50; const offset = (parseInt(page) - 1) * limit;
    const params = []; let where = 'WHERE 1=1';
    if (action) { params.push(`%${action}%`); where += ` AND al.action ILIKE $${params.length}`; }
    params.push(limit, offset);
    const { rows } = await db.query(
      `SELECT al.*, u.email as actor_email FROM audit_logs al LEFT JOIN users u ON al.actor_id=u.id ${where} ORDER BY al.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const { rows: [{ cnt }] } = await db.query(`SELECT COUNT(*) AS cnt FROM audit_logs ${where}`, params.slice(0, -2));
    res.render('admin/audit', { title: 'Audit Logs', logs: rows, total: parseInt(cnt), page: parseInt(page), limit, action });
  } catch (err) { next(err); }
};

module.exports = {
  showDashboard, showUsers, updateUserStatus, updateUserRole,
  showDeposits, approveDeposit, rejectDeposit,
  showWithdrawals, approveWithdrawal, rejectWithdrawal,
  showSettings, updateSetting, showAuditLogs,
};
