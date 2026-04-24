'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');
const upload = require('../config/multer');
const ctrl = require('../controllers/walletController');

const csrfProtection = csrf({ cookie: false });
router.use(requireAuth, csrfProtection);

router.get('/',                ctrl.showWallet);
router.get('/deposit',         ctrl.showDeposit);
router.post('/deposit',        uploadLimiter, upload.single('proof'), ctrl.submitDeposit);
router.get('/withdraw',        ctrl.showWithdraw);
router.post('/withdraw',       ctrl.submitWithdrawal);
router.get('/transactions',    ctrl.showTransactions);

module.exports = router;
