'use strict';

const requireAuth = (req, res, next) => {
  if (!req.session.user) {
    req.session.flash = { error: 'Please sign in to continue.' };
    return res.redirect(`/auth/login?next=${encodeURIComponent(req.originalUrl)}`);
  }
  next();
};

const requireAdmin = (req, res, next) => {
  if (!req.session.user) {
    req.session.flash = { error: 'Please sign in to continue.' };
    return res.redirect('/auth/login');
  }
  if (req.session.user.role !== 'admin') {
    return res.status(403).render('errors/403', { title: 'Access Denied' });
  }
  next();
};

const requireGuest = (req, res, next) => {
  if (req.session.user) return res.redirect('/dashboard');
  next();
};

module.exports = { requireAuth, requireAdmin, requireGuest };
