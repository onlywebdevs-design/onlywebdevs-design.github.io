'use strict';

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiter');
const { getAllPrices, getOHLCV } = require('../services/marketDataService');
const { getUnread, markRead, markAllRead } = require('../services/notificationService');
const { getBalance } = require('../services/balanceService');
const db = require('../config/database');

router.use(apiLimiter);

// Public market data
router.get('/prices', (req, res) => res.json({ success: true, data: getAllPrices() }));
router.get('/assets', async (req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT * FROM assets WHERE is_active=TRUE ORDER BY symbol`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
});
router.get('/ohlcv/:assetId', async (req, res, next) => {
  try {
    const data = await getOHLCV(req.params.assetId, req.query.interval || '1h', parseInt(req.query.limit || '100'));
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// Protected endpoints
router.use(requireAuth);

router.get('/balance', async (req, res, next) => {
  try {
    const balance = await getBalance(req.session.user.id);
    res.json({ success: true, data: balance });
  } catch (err) { next(err); }
});

router.get('/notifications', async (req, res, next) => {
  try {
    const notifications = await getUnread(req.session.user.id);
    res.json({ success: true, data: notifications });
  } catch (err) { next(err); }
});
router.post('/notifications/:id/read', async (req, res, next) => {
  try {
    await markRead(req.params.id, req.session.user.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});
router.post('/notifications/read-all', async (req, res, next) => {
  try {
    await markAllRead(req.session.user.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

router.get('/watchlist', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT a.* FROM watchlists w JOIN assets a ON w.asset_id=a.id WHERE w.user_id=$1`,
      [req.session.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
});

module.exports = router;
