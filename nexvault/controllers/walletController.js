'use strict';

const db = require('../config/database');
const { getBalance, debitBalance } = require('../services/balanceService');
const notif = require('../services/notificationService');
const audit = require('../services/auditService');

const showWallet = async (req, res, next) => {
  try {
    const userId = req.session.user.id;
    const balance = await getBalance(userId);
    const { rows: deposits } = await db.query(
      `SELECT * FROM deposits WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`, [userId]
    );
    const { rows: withdrawals } = await db.query(
      `SELECT * FROM withdrawals WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`, [userId]
    );
    res.render('wallet/index', { title: 'Wallet', balance, deposits, withdrawals, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const showDeposit = async (req, res, next) => {
  try {
    const balance = await getBalance(req.session.user.id);
    res.render('wallet/deposit', { title: 'Deposit Funds', balance, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const submitDeposit = async (req, res, next) => {
  try {
    const { amount, method, currency = 'USD' } = req.body;
    const userId = req.session.user.id;
    const proofUrl = req.file ? `/uploads/${req.file.filename}` : null;
    const amt = parseFloat(amount);

    if (isNaN(amt) || amt <= 0) {
      req.session.flash = { error: 'Invalid amount.' };
      return res.redirect('/wallet/deposit');
    }

    const { rows: [deposit] } = await db.query(
      `INSERT INTO deposits (user_id, amount, currency, method, proof_url) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [userId, amt, currency, method, proofUrl]
    );

    await notif.create({
      userId,
      type: 'deposit',
      title: 'Deposit Request Received',
      message: `Your deposit of $${amt.toFixed(2)} is pending admin review.`,
      link: '/wallet',
    });

    await audit.log({ actorId: userId, actorEmail: req.session.user.email, action: 'DEPOSIT_REQUEST', entityType: 'deposit', entityId: deposit.id, after: { amount: amt, method }, ip: req.ip });

    req.session.flash = { success: 'Deposit request submitted. Pending admin approval.' };
    res.redirect('/wallet');
  } catch (err) { next(err); }
};

const showWithdraw = async (req, res, next) => {
  try {
    const balance = await getBalance(req.session.user.id);
    res.render('wallet/withdraw', { title: 'Withdraw Funds', balance, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const submitWithdrawal = async (req, res, next) => {
  try {
    const { amount, method, destination, currency = 'USD' } = req.body;
    const userId = req.session.user.id;
    const amt = parseFloat(amount);
    const balance = await getBalance(userId);

    if (isNaN(amt) || amt <= 0) {
      req.session.flash = { error: 'Invalid amount.' };
      return res.redirect('/wallet/withdraw');
    }
    if (balance.available < amt) {
      req.session.flash = { error: 'Insufficient available balance.' };
      return res.redirect('/wallet/withdraw');
    }

    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await debitBalance(client, userId, amt);
      const { rows: [withdrawal] } = await client.query(
        `INSERT INTO withdrawals (user_id, amount, currency, method, destination) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [userId, amt, currency, method, destination]
      );
      await client.query('COMMIT');

      await notif.create({
        userId, type: 'withdrawal', title: 'Withdrawal Submitted',
        message: `Withdrawal of $${amt.toFixed(2)} is pending admin review.`, link: '/wallet',
      });
      await audit.log({ actorId: userId, actorEmail: req.session.user.email, action: 'WITHDRAWAL_REQUEST', entityType: 'withdrawal', entityId: withdrawal.id, after: { amount: amt, method, destination }, ip: req.ip });
    } catch (err2) {
      await client.query('ROLLBACK');
      throw err2;
    } finally { client.release(); }

    req.session.flash = { success: 'Withdrawal request submitted. Pending admin approval.' };
    res.redirect('/wallet');
  } catch (err) { next(err); }
};

const showTransactions = async (req, res, next) => {
  try {
    const userId = req.session.user.id;
    const { rows } = await db.query(
      `(SELECT id, amount, currency, status, 'deposit' AS type, method, created_at FROM deposits WHERE user_id=$1)
       UNION ALL
       (SELECT id, amount, currency, status, 'withdrawal' AS type, method, created_at FROM withdrawals WHERE user_id=$1)
       ORDER BY created_at DESC LIMIT 100`,
      [userId]
    );
    const balance = await getBalance(userId);
    res.render('wallet/transactions', { title: 'Transaction History', transactions: rows, balance });
  } catch (err) { next(err); }
};

module.exports = { showWallet, showDeposit, submitDeposit, showWithdraw, submitWithdrawal, showTransactions };
