'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireGuest } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const ctrl = require('../controllers/authController');

const csrfProtection = csrf({ cookie: false });

router.get('/login',          requireGuest, csrfProtection, ctrl.showLogin);
router.post('/login',         requireGuest, authLimiter, csrfProtection, ctrl.loginValidators, ctrl.handleValidation, ctrl.login);

router.get('/signup',         requireGuest, csrfProtection, ctrl.showSignup);
router.post('/signup',        requireGuest, authLimiter, csrfProtection, ctrl.signupValidators, ctrl.handleValidation, ctrl.signup);

router.get('/forgot-password', requireGuest, csrfProtection, ctrl.showForgot);
router.post('/forgot-password', requireGuest, authLimiter, csrfProtection, ctrl.forgotPassword);

router.get('/reset-password/:token',  requireGuest, csrfProtection, ctrl.showReset);
router.post('/reset-password/:token', requireGuest, csrfProtection, ctrl.resetPassword);

router.post('/logout', ctrl.logout);

module.exports = router;
