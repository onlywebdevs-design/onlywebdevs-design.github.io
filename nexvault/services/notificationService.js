'use strict';

const db = require('../config/database');

async function create({ userId, type, title, message, link = null }) {
  await db.query(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES ($1,$2,$3,$4,$5)`,
    [userId, type, title, message, link]
  );
}

async function getUnread(userId) {
  const { rows } = await db.query(
    `SELECT * FROM notifications WHERE user_id=$1 AND is_read=FALSE ORDER BY created_at DESC LIMIT 20`,
    [userId]
  );
  return rows;
}

async function markRead(notificationId, userId) {
  await db.query(
    `UPDATE notifications SET is_read=TRUE WHERE id=$1 AND user_id=$2`,
    [notificationId, userId]
  );
}

async function markAllRead(userId) {
  await db.query(`UPDATE notifications SET is_read=TRUE WHERE user_id=$1`, [userId]);
}

module.exports = { create, getUnread, markRead, markAllRead };
