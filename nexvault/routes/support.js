'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/supportController');

const csrfProtection = csrf({ cookie: false });

router.get('/faq',      ctrl.showFaq);
router.get('/',         csrfProtection, ctrl.showHelp);
router.post('/ticket',  requireAuth, csrfProtection, ctrl.createTicket);

module.exports = router;
