'use strict';

const db = require('../config/database');
const authService = require('../services/authService');
const audit = require('../services/auditService');

const showGeneral = async (req, res, next) => {
  try {
    const { rows: [profile] } = await db.query(
      `SELECT p.*, u.email, u.username FROM profiles p JOIN users u ON p.user_id=u.id WHERE p.user_id=$1`,
      [req.session.user.id]
    );
    res.render('settings/general', { title: 'General Settings', profile, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const updateGeneral = async (req, res, next) => {
  try {
    const { firstName, lastName, phone, country, city, timezone, bio } = req.body;
    const userId = req.session.user.id;
    await db.query(
      `UPDATE profiles SET first_name=$1, last_name=$2, phone=$3, country=$4, city=$5, timezone=$6, bio=$7, updated_at=NOW() WHERE user_id=$8`,
      [firstName, lastName, phone, country, city, timezone, bio, userId]
    );
    await audit.log({ actorId: userId, actorEmail: req.session.user.email, action: 'PROFILE_UPDATE', entityType: 'profile', entityId: userId, ip: req.ip });
    req.session.flash = { success: 'Profile updated.' };
    res.redirect('/settings');
  } catch (err) { next(err); }
};

const updateAvatar = async (req, res, next) => {
  try {
    if (!req.file) { req.session.flash = { error: 'No file uploaded.' }; return res.redirect('/settings'); }
    const avatarUrl = `/uploads/${req.file.filename}`;
    await db.query(`UPDATE profiles SET avatar_url=$1 WHERE user_id=$2`, [avatarUrl, req.session.user.id]);
    req.session.flash = { success: 'Avatar updated.' };
    res.redirect('/settings');
  } catch (err) { next(err); }
};

const showSecurity = async (req, res, next) => {
  try {
    const { rows: [user] } = await db.query(`SELECT two_fa_enabled, last_login_at, login_ip FROM users WHERE id=$1`, [req.session.user.id]);
    res.render('settings/security', { title: 'Security Settings', user, csrfToken: req.csrfToken() });
  } catch (err) { next(err); }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const { rows: [user] } = await db.query(`SELECT password_hash FROM users WHERE id=$1`, [req.session.user.id]);
    const valid = await authService.verifyPassword(currentPassword, user.password_hash);
    if (!valid) { req.session.flash = { error: 'Current password is incorrect.' }; return res.redirect('/settings/security'); }
    if (newPassword !== confirmPassword || newPassword.length < 8) {
      req.session.flash = { error: 'New passwords must match and be at least 8 characters.' };
      return res.redirect('/settings/security');
    }
    await authService.updatePassword(req.session.user.id, newPassword);
    await audit.log({ actorId: req.session.user.id, actorEmail: req.session.user.email, action: 'PASSWORD_CHANGE', entityType: 'user', entityId: req.session.user.id, ip: req.ip });
    req.session.flash = { success: 'Password changed successfully.' };
    res.redirect('/settings/security');
  } catch (err) { next(err); }
};

module.exports = { showGeneral, updateGeneral, updateAvatar, showSecurity, changePassword };
