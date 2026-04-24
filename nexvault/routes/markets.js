'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/marketsController');

const csrfProtection = csrf({ cookie: false });

router.get('/', ctrl.showMarkets);
router.get('/asset/:id', csrfProtection, ctrl.showAsset);
router.post('/asset/:assetId/watchlist', requireAuth, csrfProtection, ctrl.toggleWatchlist);

module.exports = router;
