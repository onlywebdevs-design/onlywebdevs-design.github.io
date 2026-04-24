'use strict';

const { getAssets, getAssetById, getPrice, getAllPrices, generateOHLCV } = require('../services/marketDataService');
const { openTrade, closeTrade, getOpenTrades, getOpenOrders, cancelOrder } = require('../services/tradingService');
const { getBalance } = require('../services/balanceService');

const showTerminal = async (req, res, next) => {
  try {
    const { symbol } = req.query;
    const userId = req.session.user.id;

    const [assets, balance] = await Promise.all([getAssets(), getBalance(userId)]);
    let selectedAsset = assets[0];
    if (symbol) {
      const found = assets.find(a => a.symbol === symbol);
      if (found) selectedAsset = found;
    }

    const priceData = getPrice(selectedAsset?.id) || { price: selectedAsset?.base_price };
    const chartData = selectedAsset ? generateOHLCV(selectedAsset.id, 100) : [];
    const openTrades = await getOpenTrades(userId);

    res.render('trading/terminal', {
      title: `Trading – ${selectedAsset?.symbol || 'Terminal'}`,
      assets, selectedAsset, priceData, chartData: JSON.stringify(chartData),
      openTrades, balance, csrfToken: req.csrfToken(),
    });
  } catch (err) { next(err); }
};

const placeOrder = async (req, res, next) => {
  try {
    const { assetId, side, quantity, leverage = 1, stopLoss, takeProfit } = req.body;
    const userId = req.session.user.id;

    const asset = await getAssetById(assetId);
    if (!asset) return res.status(404).json({ success: false, error: 'Asset not found' });

    const qty = parseFloat(quantity);
    const lev = parseInt(leverage, 10);

    if (isNaN(qty) || qty <= 0) return res.status(400).json({ success: false, error: 'Invalid quantity' });
    if (lev < 1 || lev > asset.leverage_max) return res.status(400).json({ success: false, error: `Leverage must be 1–${asset.leverage_max}` });

    const result = await openTrade({
      userId, assetId, side: side === 'buy' ? 'buy' : 'sell',
      quantity: qty, leverage: lev,
      stopLoss: stopLoss ? parseFloat(stopLoss) : null,
      takeProfit: takeProfit ? parseFloat(takeProfit) : null,
    });

    res.json({ success: true, trade: result.trade });
  } catch (err) {
    if (err.message.includes('Insufficient')) return res.status(400).json({ success: false, error: err.message });
    next(err);
  }
};

const closePosition = async (req, res, next) => {
  try {
    const { tradeId } = req.params;
    const userId = req.session.user.id;
    const result = await closeTrade({ tradeId, userId });
    res.json({ success: true, ...result });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ success: false, error: err.message });
    next(err);
  }
};

const showOpenOrders = async (req, res, next) => {
  try {
    const orders = await getOpenOrders(req.session.user.id);
    res.render('trading/orders', { title: 'Open Orders', orders, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const cancelOrderAction = async (req, res, next) => {
  try {
    await cancelOrder(req.params.orderId, req.session.user.id);
    req.session.flash = { success: 'Order cancelled.' };
    res.redirect('/trading/orders');
  } catch (err) { next(err); }
};

// SSE endpoint for live price streaming
const priceStream = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = () => {
    const prices = getAllPrices();
    res.write(`data: ${JSON.stringify(prices)}\n\n`);
  };

  send();
  const interval = setInterval(send, 2000);

  req.on('close', () => {
    clearInterval(interval);
    res.end();
  });
};

module.exports = { showTerminal, placeOrder, closePosition, showOpenOrders, cancelOrderAction, priceStream };
