'use strict';

const db = require('../config/database');

// In-memory price cache for real-time simulation
const priceCache = new Map();

function simulatePrice(basePrice, volatility = 0.002) {
  const change = (Math.random() - 0.5) * 2 * volatility;
  return parseFloat((basePrice * (1 + change)).toFixed(8));
}

async function seedInitialPrices() {
  const { rows } = await db.query(`SELECT id, symbol, base_price FROM assets WHERE is_active=TRUE`);
  rows.forEach(asset => {
    priceCache.set(asset.id, {
      symbol: asset.symbol,
      price: parseFloat(asset.base_price),
      basePrice: parseFloat(asset.base_price),
      change24h: 0,
      high24h: parseFloat(asset.base_price),
      low24h: parseFloat(asset.base_price),
      volume24h: Math.random() * 1000000 + 100000,
      updatedAt: Date.now(),
    });
  });
}

function tickPrices() {
  priceCache.forEach((data, id) => {
    const vol = data.symbol.includes('USD') && !data.symbol.includes('BTC') ? 0.001 : 0.002;
    const newPrice = simulatePrice(data.price, vol);
    const change = ((newPrice - data.basePrice) / data.basePrice) * 100;
    priceCache.set(id, {
      ...data,
      price: newPrice,
      change24h: parseFloat(change.toFixed(4)),
      high24h: Math.max(data.high24h, newPrice),
      low24h: Math.min(data.low24h, newPrice),
      volume24h: data.volume24h + Math.random() * 1000,
      updatedAt: Date.now(),
    });
  });
}

// Start simulation ticker
let tickerInterval = null;
function startTicker(intervalMs = 2000) {
  if (tickerInterval) return;
  seedInitialPrices().then(() => {
    tickerInterval = setInterval(tickPrices, intervalMs);
  });
}

function stopTicker() {
  if (tickerInterval) {
    clearInterval(tickerInterval);
    tickerInterval = null;
  }
}

function getAllPrices() {
  const result = [];
  priceCache.forEach((data, id) => result.push({ id, ...data }));
  return result;
}

function getPrice(assetId) {
  return priceCache.get(assetId) || null;
}

async function getAssets(category = null) {
  const params = [];
  let query = `SELECT a.*, md.close as last_close FROM assets a
               LEFT JOIN LATERAL (
                 SELECT close FROM market_data WHERE asset_id=a.id ORDER BY ts DESC LIMIT 1
               ) md ON TRUE
               WHERE a.is_active=TRUE`;
  if (category) {
    params.push(category);
    query += ` AND a.category=$1`;
  }
  query += ` ORDER BY a.category, a.symbol`;
  const { rows } = await db.query(query, params);
  return rows.map(row => {
    const cached = priceCache.get(row.id);
    return { ...row, ...(cached ? { currentPrice: cached.price, change24h: cached.change24h } : {}) };
  });
}

async function getAssetById(id) {
  const { rows } = await db.query(`SELECT * FROM assets WHERE id=$1 AND is_active=TRUE`, [id]);
  return rows[0] || null;
}

async function getAssetBySymbol(symbol) {
  const { rows } = await db.query(`SELECT * FROM assets WHERE symbol=$1 AND is_active=TRUE`, [symbol]);
  return rows[0] || null;
}

async function getOHLCV(assetId, interval = '1h', limit = 100) {
  const { rows } = await db.query(
    `SELECT * FROM market_data WHERE asset_id=$1 AND interval=$2 ORDER BY ts DESC LIMIT $3`,
    [assetId, interval, limit]
  );
  return rows.reverse();
}

// Generate synthetic OHLCV from cached price simulation
function generateOHLCV(assetId, bars = 100) {
  const cached = priceCache.get(assetId);
  if (!cached) return [];
  const result = [];
  let price = cached.basePrice;
  const now = Date.now();
  for (let i = bars; i >= 0; i--) {
    const open = price;
    const high = open * (1 + Math.random() * 0.015);
    const low = open * (1 - Math.random() * 0.015);
    const close = low + Math.random() * (high - low);
    const volume = Math.random() * 1000 + 100;
    result.push({
      time: Math.floor((now - i * 60000) / 1000),
      open: parseFloat(open.toFixed(8)),
      high: parseFloat(high.toFixed(8)),
      low: parseFloat(low.toFixed(8)),
      close: parseFloat(close.toFixed(8)),
      volume: parseFloat(volume.toFixed(2)),
    });
    price = close;
  }
  return result;
}

module.exports = {
  startTicker, stopTicker, getAllPrices, getPrice,
  getAssets, getAssetById, getAssetBySymbol,
  getOHLCV, generateOHLCV, priceCache,
};
