'use strict';

const { body } = require('express-validator');
const authService = require('../services/authService');
const auditService = require('../services/auditService');
const { handleValidation } = require('../middleware/validate');

// ── Show forms ────────────────────────────────────────────────
const showLogin = (req, res) => res.render('auth/login', { title: 'Sign In', csrfToken: req.csrfToken() });
const showSignup = (req, res) => res.render('auth/signup', { title: 'Create Account', csrfToken: req.csrfToken() });
const showForgot = (req, res) => res.render('auth/forgot-password', { title: 'Reset Password', csrfToken: req.csrfToken() });
const showReset = async (req, res) => {
  const { token } = req.params;
  res.render('auth/reset-password', { title: 'Set New Password', token, csrfToken: req.csrfToken() });
};

// ── Signup validators ─────────────────────────────────────────
const signupValidators = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('username').trim().isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_]+$/).withMessage('Username 3-30 chars, letters/numbers/underscore only'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
  body('terms').equals('on').withMessage('You must accept the terms'),
];

const loginValidators = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

// ── Signup action ─────────────────────────────────────────────
const signup = async (req, res, next) => {
  try {
    const { email, username, password, referral } = req.body;

    const existing = await authService.findByEmail(email);
    if (existing) {
      req.session.flash = { error: 'Email already registered.', old: req.body };
      return res.redirect('/auth/signup');
    }

    let referredBy = null;
    if (referral) {
      const referrer = await authService.findByEmail(referral); // try by referral code via query
      if (referrer) referredBy = referrer.id;
    }

    const user = await authService.createUser({ email, username, password, referredBy });

    await auditService.log({
      actorId: user.id, actorEmail: email, action: 'USER_SIGNUP',
      entityType: 'user', entityId: user.id, ip: req.ip, userAgent: req.headers['user-agent'],
    });

    req.session.flash = { success: 'Account created! Please sign in.' };
    res.redirect('/auth/login');
  } catch (err) {
    if (err.message?.includes('Maximum of 3 admin')) {
      req.session.flash = { error: 'Admin limit reached.' };
      return res.redirect('/auth/signup');
    }
    next(err);
  }
};

// ── Login action ──────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await authService.findByEmail(email);

    if (!user || !(await authService.verifyPassword(password, user.password_hash))) {
      req.session.flash = { error: 'Invalid credentials.', old: { email } };
      return res.redirect('/auth/login');
    }

    if (user.status === 'suspended') {
      req.session.flash = { error: 'Your account has been suspended. Contact support.' };
      return res.redirect('/auth/login');
    }

    await authService.updateLastLogin(user.id, req.ip);

    req.session.user = { id: user.id, email: user.email, username: user.username, role: user.role };
    req.session.save(() => {
      const next = req.query.next || (user.role === 'admin' ? '/admin/dashboard' : '/dashboard');
      res.redirect(next);
    });

    await auditService.log({
      actorId: user.id, actorEmail: email, action: 'USER_LOGIN',
      entityType: 'user', entityId: user.id, ip: req.ip, userAgent: req.headers['user-agent'],
    });
  } catch (err) { next(err); }
};

// ── Logout ────────────────────────────────────────────────────
const logout = (req, res) => {
  const userId = req.session.user?.id;
  const email = req.session.user?.email;
  req.session.destroy(async () => {
    res.clearCookie('nvs');
    await auditService.log({ actorId: userId, actorEmail: email, action: 'USER_LOGOUT', ip: req.ip });
    res.redirect('/auth/login');
  });
};

// ── Forgot password ───────────────────────────────────────────
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await authService.findByEmail(email);
    // Always show success to prevent email enumeration
    if (user) {
      const token = await authService.createPasswordReset(user.id);
      // In production: send email with token. Here we log it.
      console.info(`[DEV] Password reset token for ${email}: ${token}`);
    }
    req.session.flash = { success: 'If that email exists, a reset link has been sent.' };
    res.redirect('/auth/forgot-password');
  } catch (err) { next(err); }
};

// ── Reset password ────────────────────────────────────────────
const resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (password !== confirmPassword || password.length < 8) {
      req.session.flash = { error: 'Passwords must match and be at least 8 characters.' };
      return res.redirect(`/auth/reset-password/${token}`);
    }

    const reset = await authService.consumePasswordReset(token);
    if (!reset) {
      req.session.flash = { error: 'Reset link is invalid or expired.' };
      return res.redirect('/auth/forgot-password');
    }

    await authService.updatePassword(reset.user_id, password);
    req.session.flash = { success: 'Password updated. Please sign in.' };
    res.redirect('/auth/login');
  } catch (err) { next(err); }
};

module.exports = {
  showLogin, showSignup, showForgot, showReset,
  signupValidators, loginValidators, handleValidation,
  signup, login, logout, forgotPassword, resetPassword,
};
