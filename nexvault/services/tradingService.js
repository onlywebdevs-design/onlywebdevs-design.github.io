'use strict';

const db = require('../config/database');
const { getPrice } = require('./marketDataService');
const { lockMargin, releaseMargin } = require('./balanceService');
const notif = require('./notificationService');

const TRADING_FEE_PCT = parseFloat(process.env.TRADING_FEE_PCT || '0.1') / 100;

function calcPnl(side, entryPrice, exitPrice, quantity, leverage = 1) {
  const raw = side === 'buy'
    ? (exitPrice - entryPrice) * quantity * leverage
    : (entryPrice - exitPrice) * quantity * leverage;
  return parseFloat(raw.toFixed(8));
}

function calcFee(notionalValue) {
  return parseFloat((notionalValue * TRADING_FEE_PCT).toFixed(8));
}

async function openTrade({ userId, assetId, side, quantity, leverage = 1, stopLoss = null, takeProfit = null }) {
  const priceData = getPrice(assetId);
  if (!priceData) throw new Error('Asset price unavailable');

  const entryPrice = priceData.price;
  const notionalValue = entryPrice * quantity;
  const marginRequired = notionalValue / leverage;
  const fee = calcFee(notionalValue);
  const totalMargin = marginRequired + fee;

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Lock margin from balance
    await lockMargin(client, userId, totalMargin);

    // Create order record
    const { rows: [order] } = await client.query(
      `INSERT INTO orders
         (user_id, asset_id, side, type, quantity, price, status, leverage, margin_used, filled_qty, avg_fill)
       VALUES ($1,$2,$3,'market',$4,$5,'filled',$6,$7,$4,$5) RETURNING *`,
      [userId, assetId, side, quantity, entryPrice, leverage, totalMargin]
    );

    // Create trade record
    const { rows: [trade] } = await client.query(
      `INSERT INTO trades
         (user_id, order_id, asset_id, side, quantity, entry_price, stop_loss, take_profit, leverage, margin_used, fee, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'open') RETURNING *`,
      [userId, order.id, assetId, side, quantity, entryPrice, stopLoss, takeProfit, leverage, marginRequired, fee]
    );

    await client.query('COMMIT');

    await notif.create({
      userId,
      type: 'trade',
      title: 'Trade Opened',
      message: `${side.toUpperCase()} ${quantity} @ $${entryPrice.toLocaleString()} (${leverage}x leverage)`,
      link: '/portfolio/positions',
    });

    return { trade, order };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function closeTrade({ tradeId, userId }) {
  const { rows: [trade] } = await db.query(
    `SELECT t.*, a.symbol FROM trades t JOIN assets a ON t.asset_id=a.id WHERE t.id=$1 AND t.user_id=$2 AND t.status='open'`,
    [tradeId, userId]
  );
  if (!trade) throw new Error('Trade not found or already closed');

  const priceData = getPrice(trade.asset_id);
  if (!priceData) throw new Error('Asset price unavailable');

  const exitPrice = priceData.price;
  const pnl = calcPnl(trade.side, parseFloat(trade.entry_price), exitPrice, parseFloat(trade.quantity), parseInt(trade.leverage));
  const closeFee = calcFee(exitPrice * parseFloat(trade.quantity));
  const netPnl = parseFloat((pnl - closeFee).toFixed(8));
  const pnlPct = parseFloat(((netPnl / parseFloat(trade.margin_used)) * 100).toFixed(4));

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    await releaseMargin(client, userId, parseFloat(trade.margin_used), netPnl);

    await client.query(
      `UPDATE trades SET exit_price=$1, pnl=$2, pnl_pct=$3, status='closed', closed_at=NOW(), fee=fee+$4
       WHERE id=$5`,
      [exitPrice, netPnl, pnlPct, closeFee, tradeId]
    );

    await client.query(
      `UPDATE orders SET status='filled', updated_at=NOW() WHERE id=$1`,
      [trade.order_id]
    );

    await client.query('COMMIT');

    const pnlLabel = netPnl >= 0 ? `+$${netPnl.toFixed(2)}` : `-$${Math.abs(netPnl).toFixed(2)}`;
    await notif.create({
      userId,
      type: 'trade',
      title: 'Trade Closed',
      message: `${trade.symbol} closed at $${exitPrice.toLocaleString()} | P&L: ${pnlLabel}`,
      link: '/portfolio/history',
    });

    return { exitPrice, pnl: netPnl, pnlPct };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getOpenTrades(userId) {
  const { rows } = await db.query(
    `SELECT t.*, a.symbol, a.name, a.category
     FROM trades t JOIN assets a ON t.asset_id=a.id
     WHERE t.user_id=$1 AND t.status='open'
     ORDER BY t.opened_at DESC`,
    [userId]
  );
  return rows.map(t => {
    const priceData = getPrice(t.asset_id);
    const currentPrice = priceData ? priceData.price : parseFloat(t.entry_price);
    const unrealizedPnl = calcPnl(t.side, parseFloat(t.entry_price), currentPrice, parseFloat(t.quantity), parseInt(t.leverage));
    return { ...t, currentPrice, unrealizedPnl: parseFloat(unrealizedPnl.toFixed(2)) };
  });
}

async function getTradeHistory(userId, limit = 50, offset = 0) {
  const { rows } = await db.query(
    `SELECT t.*, a.symbol, a.name FROM trades t
     JOIN assets a ON t.asset_id=a.id
     WHERE t.user_id=$1 AND t.status='closed'
     ORDER BY t.closed_at DESC LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  return rows;
}

async function getOpenOrders(userId) {
  const { rows } = await db.query(
    `SELECT o.*, a.symbol, a.name FROM orders o
     JOIN assets a ON o.asset_id=a.id
     WHERE o.user_id=$1 AND o.status='open'
     ORDER BY o.created_at DESC`,
    [userId]
  );
  return rows;
}

async function cancelOrder(orderId, userId) {
  const { rows } = await db.query(
    `UPDATE orders SET status='cancelled', updated_at=NOW()
     WHERE id=$1 AND user_id=$2 AND status='open' RETURNING *`,
    [orderId, userId]
  );
  if (!rows.length) throw new Error('Order not found or cannot be cancelled');
  return rows[0];
}

module.exports = { openTrade, closeTrade, getOpenTrades, getTradeHistory, getOpenOrders, cancelOrder, calcPnl };
