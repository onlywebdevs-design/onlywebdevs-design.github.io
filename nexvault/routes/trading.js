'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/tradingController');

const csrfProtection = csrf({ cookie: false });

// SSE endpoint doesn't need CSRF but needs auth
router.get('/stream', requireAuth, ctrl.priceStream);

router.use(requireAuth, csrfProtection);

router.get('/',                ctrl.showTerminal);
router.post('/order',          ctrl.placeOrder);
router.post('/close/:tradeId', ctrl.closePosition);
router.get('/orders',          ctrl.showOpenOrders);
router.post('/orders/:orderId/cancel', ctrl.cancelOrderAction);

module.exports = router;
