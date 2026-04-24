'use strict';

const db = require('../config/database');

async function getBalance(userId) {
  const { rows } = await db.query(`SELECT * FROM balances WHERE user_id=$1`, [userId]);
  return rows[0] || null;
}

async function creditBalance(client, userId, amount) {
  const { rows } = await client.query(
    `UPDATE balances
     SET available = available + $1,
         total_deposited = total_deposited + $1,
         updated_at = NOW()
     WHERE user_id = $2
     RETURNING *`,
    [amount, userId]
  );
  if (!rows.length) throw new Error('Balance record not found');
  return rows[0];
}

async function debitBalance(client, userId, amount) {
  const { rows } = await client.query(
    `UPDATE balances
     SET available = available - $1,
         total_withdrawn = total_withdrawn + $1,
         updated_at = NOW()
     WHERE user_id = $2 AND available >= $1
     RETURNING *`,
    [amount, userId]
  );
  if (!rows.length) throw new Error('Insufficient balance or record not found');
  return rows[0];
}

async function lockMargin(client, userId, amount) {
  const { rows } = await client.query(
    `UPDATE balances
     SET available = available - $1,
         locked = locked + $1,
         updated_at = NOW()
     WHERE user_id = $2 AND available >= $1
     RETURNING *`,
    [amount, userId]
  );
  if (!rows.length) throw new Error('Insufficient balance for margin');
  return rows[0];
}

async function releaseMargin(client, userId, amount, pnl = 0) {
  const { rows } = await client.query(
    `UPDATE balances
     SET available = available + $1 + $2,
         locked = locked - $1,
         total_pnl = total_pnl + $2,
         updated_at = NOW()
     WHERE user_id = $3
     RETURNING *`,
    [amount, pnl, userId]
  );
  if (!rows.length) throw new Error('Balance record not found');
  return rows[0];
}

module.exports = { getBalance, creditBalance, debitBalance, lockMargin, releaseMargin };
