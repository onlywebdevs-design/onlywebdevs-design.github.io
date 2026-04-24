'use strict';

const { logger } = require('../config/logger');

const errorHandler = (err, req, res, next) => {
  // CSRF token error
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('errors/403', { title: 'Invalid CSRF Token' });
  }

  // Multer file type error
  if (err.message && err.message.includes('Only .png')) {
    req.session.flash = { error: err.message };
    return res.redirect('back');
  }

  const status = err.status || err.statusCode || 500;
  logger.error('Unhandled error', {
    status,
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    user: req.session.user?.id,
  });

  if (status === 404) return res.status(404).render('errors/404', { title: 'Not Found' });

  const isDev = process.env.NODE_ENV !== 'production';
  res.status(status).render('errors/500', {
    title: 'Server Error',
    message: isDev ? err.message : 'An unexpected error occurred.',
    stack: isDev ? err.stack : null,
  });
};

module.exports = errorHandler;
