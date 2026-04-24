'use strict';

const db = require('../config/database');

async function log({ actorId, actorEmail, action, entityType, entityId, before, after, ip, userAgent }) {
  try {
    await db.query(
      `INSERT INTO audit_logs
         (actor_id, actor_email, action, entity_type, entity_id, before_val, after_val, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [actorId, actorEmail, action, entityType, entityId,
       before ? JSON.stringify(before) : null,
       after  ? JSON.stringify(after)  : null,
       ip, userAgent]
    );
  } catch (err) {
    // Non-fatal – log to stderr but don't break the request
    console.error('Audit log write failed:', err.message);
  }
}

module.exports = { log };
