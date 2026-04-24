'use strict';

const db = require('../config/database');
const { getOpenTrades, getTradeHistory } = require('../services/tradingService');
const { getBalance } = require('../services/balanceService');

const showPortfolio = async (req, res, next) => {
  try {
    const userId = req.session.user.id;
    const [balance, openTrades] = await Promise.all([getBalance(userId), getOpenTrades(userId)]);

    const { rows: [summary] } = await db.query(
      `SELECT COALESCE(SUM(pnl), 0) AS realized_pnl,
              COUNT(*) FILTER (WHERE status='closed') AS closed_trades,
              COUNT(*) FILTER (WHERE status='open') AS open_trades,
              COUNT(*) FILTER (WHERE status='closed' AND pnl > 0) AS wins,
              COUNT(*) FILTER (WHERE status='closed' AND pnl < 0) AS losses
       FROM trades WHERE user_id=$1`, [userId]
    );

    const unrealizedTotal = openTrades.reduce((sum, t) => sum + t.unrealizedPnl, 0);
    res.render('portfolio/index', { title: 'Portfolio', balance, openTrades, summary, unrealizedTotal: parseFloat(unrealizedTotal.toFixed(2)) });
  } catch (err) { next(err); }
};

const showPositions = async (req, res, next) => {
  try {
    const openTrades = await getOpenTrades(req.session.user.id);
    const balance = await getBalance(req.session.user.id);
    res.render('portfolio/positions', { title: 'Open Positions', openTrades, balance, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const showHistory = async (req, res, next) => {
  try {
    const { page = 1 } = req.query;
    const limit = 30; const offset = (parseInt(page) - 1) * limit;
    const history = await getTradeHistory(req.session.user.id, limit, offset);
    const { rows: [{ cnt }] } = await db.query(`SELECT COUNT(*) AS cnt FROM trades WHERE user_id=$1 AND status='closed'`, [req.session.user.id]);
    res.render('portfolio/history', { title: 'Trade History', history, total: parseInt(cnt), page: parseInt(page), limit });
  } catch (err) { next(err); }
};

module.exports = { showPortfolio, showPositions, showHistory };
