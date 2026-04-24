'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const db = require('../config/database');
const csrfProtection = csrf({ cookie: false });

router.get('/', csrfProtection, async (req, res, next) => {
  try {
    const { rows: assets } = await db.query(`SELECT * FROM assets WHERE is_active=TRUE ORDER BY category, symbol LIMIT 8`);
    res.render('home', { title: 'NexVault – Trade the Future', assets, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
});

router.get('/about', (req, res) => res.render('about', { title: 'About NexVault' }));
router.get('/contact', csrfProtection, (req, res) => res.render('contact', { title: 'Contact Us', csrfToken: req.csrfToken() }));
router.post('/contact', csrfProtection, async (req, res, next) => {
  try {
    req.session.flash = { success: 'Message received. We\'ll get back to you within 24 hours.' };
    res.redirect('/contact');
  } catch (err) { next(err); }
});
router.get('/privacy', (req, res) => res.render('privacy', { title: 'Privacy Policy' }));
router.get('/terms', (req, res) => res.render('terms', { title: 'Terms & Conditions' }));

module.exports = router;
