'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/portfolioController');

router.use(requireAuth);

router.get('/',           ctrl.showPortfolio);
router.get('/positions',  ctrl.showPositions);
router.get('/history',    ctrl.showHistory);

module.exports = router;
