'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/dashboardController');

const csrfProtection = csrf({ cookie: false });

router.use(requireAuth);
router.use(csrfProtection);

router.get('/', ctrl.showDashboard);

module.exports = router;
