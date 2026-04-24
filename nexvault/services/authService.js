'use strict';

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/database');

const SALT_ROUNDS = 12;

async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function generateReferralCode(username) {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${username.slice(0, 4).toUpperCase()}${suffix}`;
}

async function findByEmail(email) {
  const { rows } = await db.query(`SELECT * FROM users WHERE email=$1`, [email.toLowerCase()]);
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await db.query(`SELECT * FROM users WHERE id=$1`, [id]);
  return rows[0] || null;
}

async function createUser({ email, username, password, referredBy = null }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const hash = await hashPassword(password);
    const referralCode = generateReferralCode(username);

    const { rows: [user] } = await client.query(
      `INSERT INTO users (email, username, password_hash, referral_code, referred_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [email.toLowerCase(), username, hash, referralCode, referredBy]
    );

    await client.query(
      `INSERT INTO profiles (user_id) VALUES ($1)`,
      [user.id]
    );

    await client.query(
      `INSERT INTO balances (user_id, available) VALUES ($1, 0)`,
      [user.id]
    );

    await client.query('COMMIT');
    return user;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function countAdmins() {
  const { rows } = await db.query(`SELECT COUNT(*) AS cnt FROM users WHERE role='admin'`);
  return parseInt(rows[0].cnt, 10);
}

async function createPasswordReset(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

  await db.query(
    `INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1,$2,$3)`,
    [userId, tokenHash, expiresAt]
  );
  return token;
}

async function consumePasswordReset(token) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const { rows } = await db.query(
    `SELECT * FROM password_resets
     WHERE token_hash=$1 AND used=FALSE AND expires_at > NOW()`,
    [tokenHash]
  );
  if (!rows.length) return null;

  await db.query(
    `UPDATE password_resets SET used=TRUE WHERE id=$1`,
    [rows[0].id]
  );
  return rows[0];
}

async function updatePassword(userId, newPassword) {
  const hash = await hashPassword(newPassword);
  await db.query(`UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2`, [hash, userId]);
}

async function updateLastLogin(userId, ip) {
  await db.query(
    `UPDATE users SET last_login_at=NOW(), login_ip=$1 WHERE id=$2`,
    [ip, userId]
  );
}

module.exports = {
  hashPassword, verifyPassword, findByEmail, findById,
  createUser, countAdmins, createPasswordReset,
  consumePasswordReset, updatePassword, updateLastLogin,
};
