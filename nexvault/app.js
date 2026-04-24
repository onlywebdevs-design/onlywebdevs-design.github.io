'use strict';

require('dotenv').config();

const express = require('express');
const path = require('path');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const csrf = require('csurf');
const cors = require('cors');

const db = require('./config/database');
const { logger, morganStream } = require('./config/logger');
const { globalLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');

// Routes
const indexRouter = require('./routes/index');
const authRouter = require('./routes/auth');
const dashboardRouter = require('./routes/dashboard');
const walletRouter = require('./routes/wallet');
const tradingRouter = require('./routes/trading');
const marketsRouter = require('./routes/markets');
const portfolioRouter = require('./routes/portfolio');
const settingsRouter = require('./routes/settings');
const supportRouter = require('./routes/support');
const referralRouter = require('./routes/referral');
const adminRouter = require('./routes/admin');
const apiRouter = require('./routes/api');
const newsRouter = require('./routes/news');
const educationRouter = require('./routes/education');
const { startTicker } = require('./services/marketDataService');

const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'],
      styleSrc: ["'self'", "'unsafe-inline'", 'cdnjs.cloudflare.com', 'fonts.googleapis.com'],
      fontSrc: ["'self'", 'fonts.gstatic.com', 'cdnjs.cloudflare.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// ── Compression & CORS ────────────────────────────────────────────────────────
app.use(compression());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || false, credentials: true }));

// ── View engine ───────────────────────────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── Static assets ─────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d' }));

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));

// ── Logging ───────────────────────────────────────────────────────────────────
app.use(morgan('combined', { stream: morganStream }));

// ── Session ───────────────────────────────────────────────────────────────────
app.use(session({
  store: new pgSession({
    pool: db,
    tableName: 'user_sessions',
    createTableIfMissing: true,
  }),
  secret: process.env.SESSION_SECRET || 'nexvault-change-in-production',
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 8, // 8 hours
  },
  name: 'nvs',
}));

// ── CSRF protection ───────────────────────────────────────────────────────────
const csrfProtection = csrf({ cookie: false });

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use(globalLimiter);

// ── Locals available to all views ─────────────────────────────────────────────
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.flash = req.session.flash || {};
  delete req.session.flash;
  res.locals.currentPath = req.path;
  res.locals.appName = 'NexVault';
  res.locals.year = new Date().getFullYear();

  // Helper for sidebar links
  res.locals.sidebarLink = (href, label, icon, currentPath) => {
    const active = currentPath === href || (href !== '/dashboard' && currentPath.startsWith(href));
    return `<a href="${href}" class="nv-sidebar-link${active ? ' active' : ''}" aria-current="${active ? 'page' : 'false'}">${icon}<span>${label}</span></a>`;
  };

  next();
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/', indexRouter);
app.use('/auth', authRouter);
app.use('/dashboard', dashboardRouter);
app.use('/wallet', walletRouter);
app.use('/trading', tradingRouter);
app.use('/markets', marketsRouter);
app.use('/portfolio', portfolioRouter);
app.use('/settings', settingsRouter);
app.use('/support', supportRouter);
app.use('/referral', referralRouter);
app.use('/admin', adminRouter);
app.use('/api/v1', apiRouter);
app.use('/news', newsRouter);
app.use('/education', educationRouter);

// Start simulated market data ticker
startTicker(2000);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).render('errors/404', { title: 'Page Not Found' });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
