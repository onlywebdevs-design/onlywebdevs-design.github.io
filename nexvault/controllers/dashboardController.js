'use strict';

const db = require('../config/database');
const { getBalance } = require('../services/balanceService');
const { getOpenTrades } = require('../services/tradingService');
const { getUnread } = require('../services/notificationService');
const { getAllPrices } = require('../services/marketDataService');

const showDashboard = async (req, res, next) => {
  try {
    const userId = req.session.user.id;

    const [balance, openTrades, notifications, priceData] = await Promise.all([
      getBalance(userId),
      getOpenTrades(userId),
      getUnread(userId),
      getAllPrices(),
    ]);

    // Recent transactions (deposits + withdrawals combined)
    const { rows: recentTx } = await db.query(
      `(SELECT id, amount, currency, status, 'deposit' AS type, created_at FROM deposits WHERE user_id=$1)
       UNION ALL
       (SELECT id, amount, currency, status, 'withdrawal' AS type, created_at FROM withdrawals WHERE user_id=$1)
       ORDER BY created_at DESC LIMIT 5`,
      [userId]
    );

    // Portfolio summary
    const { rows: [stats] } = await db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status='closed') AS total_trades,
         COALESCE(SUM(pnl) FILTER (WHERE status='closed'), 0) AS total_pnl,
         COUNT(*) FILTER (WHERE status='closed' AND pnl > 0) AS winning_trades
       FROM trades WHERE user_id=$1`,
      [userId]
    );

    const winRate = stats.total_trades > 0
      ? ((stats.winning_trades / stats.total_trades) * 100).toFixed(1)
      : '0.0';

    res.render('dashboard', {
      title: 'Dashboard',
      balance,
      openTrades,
      notifications,
      recentTx,
      stats: { ...stats, winRate },
      prices: priceData.slice(0, 8),
    });
  } catch (err) { next(err); }
};

module.exports = { showDashboard };
