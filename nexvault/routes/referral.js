'use strict';

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const db = require('../config/database');

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const userId = req.session.user.id;
    const { rows: [user] } = await db.query(`SELECT referral_code FROM users WHERE id=$1`, [userId]);
    const { rows: referrals } = await db.query(
      `SELECT u.username, u.created_at, rr.reward_amount, rr.status
       FROM referral_rewards rr JOIN users u ON rr.referee_id=u.id
       WHERE rr.referrer_id=$1 ORDER BY rr.created_at DESC`, [userId]
    );
    const { rows: [{ total }] } = await db.query(
      `SELECT COALESCE(SUM(reward_amount), 0) AS total FROM referral_rewards WHERE referrer_id=$1 AND status='paid'`, [userId]
    );
    res.render('referral', { title: 'Refer & Earn', referralCode: user?.referral_code, referrals, totalEarned: total });
  } catch (err) { next(err); }
});

module.exports = router;
