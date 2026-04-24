'use strict';

const { getAssets, getAssetById, getPrice, generateOHLCV } = require('../services/marketDataService');
const db = require('../config/database');

const showMarkets = async (req, res, next) => {
  try {
    const { category } = req.query;
    const assets = await getAssets(category || null);
    res.render('markets/overview', { title: 'Markets Overview', assets, category: category || 'all' });
  } catch (err) { next(err); }
};

const showAsset = async (req, res, next) => {
  try {
    const { id } = req.params;
    const asset = await getAssetById(id);
    if (!asset) return res.status(404).render('errors/404', { title: 'Asset Not Found' });

    const priceData = getPrice(id) || { price: parseFloat(asset.base_price), change24h: 0 };
    const chartData = generateOHLCV(id, 200);

    // Watchlist check
    let inWatchlist = false;
    if (req.session.user) {
      const { rows } = await db.query(
        `SELECT id FROM watchlists WHERE user_id=$1 AND asset_id=$2`,
        [req.session.user.id, id]
      );
      inWatchlist = rows.length > 0;
    }

    res.render('markets/asset', {
      title: `${asset.symbol} – ${asset.name}`,
      asset, priceData,
      chartData: JSON.stringify(chartData),
      inWatchlist,
      csrfToken: req.session.user ? req.csrfToken() : null,
    });
  } catch (err) { next(err); }
};

const toggleWatchlist = async (req, res, next) => {
  try {
    const { assetId } = req.params;
    const userId = req.session.user.id;
    const { rows } = await db.query(`SELECT id FROM watchlists WHERE user_id=$1 AND asset_id=$2`, [userId, assetId]);
    if (rows.length) {
      await db.query(`DELETE FROM watchlists WHERE user_id=$1 AND asset_id=$2`, [userId, assetId]);
      res.json({ success: true, watching: false });
    } else {
      await db.query(`INSERT INTO watchlists (user_id, asset_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [userId, assetId]);
      res.json({ success: true, watching: true });
    }
  } catch (err) { next(err); }
};

module.exports = { showMarkets, showAsset, toggleWatchlist };
