# NexVault – Luxury Trading Broker Simulator

> **⚠️ EDUCATIONAL DEMO PLATFORM** – All balances, trades, and transactions are 100% simulated. No real money is involved.

A professional-grade, full-stack trading simulator built with Express.js, PostgreSQL, EJS, TailwindCSS, and GSAP.

---

## Brand Identity

**NexVault** – *Trade the Future, Without the Risk*

A luxury, futuristic trading simulator that replicates a real brokerage experience with zero real-money risk. Dark glassmorphism aesthetic with gold accents, live-streamed simulated market data, and institutional-grade trading tools.

**Color Palette:**
| Token | Value | Use |
|---|---|---|
| `--color-space` | `#0A0E1A` | Page background |
| `--color-midnight` | `#111827` | Card backgrounds |
| `--color-gold` | `#C9A84C` | Primary accent, CTAs |
| `--color-cyan` | `#00D4FF` | Data highlights |
| `--color-emerald` | `#00E676` | Positive P&L, success |
| `--color-platinum` | `#E8EAF0` | Body text |

---

## Sitemap (36 Pages)

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Landing/Home page |
| `/about` | Public | Platform about |
| `/contact` | Public | Contact form |
| `/privacy` | Public | Privacy policy |
| `/terms` | Public | Terms & conditions |
| `/auth/login` | Guest only | Sign in |
| `/auth/signup` | Guest only | Create account |
| `/auth/forgot-password` | Guest only | Password reset request |
| `/auth/reset-password/:token` | Guest only | Set new password |
| `/markets` | Public | Markets overview |
| `/markets/asset/:id` | Public | Asset details + chart |
| `/news` | Public | Market news |
| `/education` | Public | Trading academy |
| `/support` | Public/Auth | Help center + tickets |
| `/support/faq` | Public | FAQ accordion |
| `/dashboard` | Auth | Main dashboard |
| `/portfolio` | Auth | Portfolio overview |
| `/portfolio/positions` | Auth | Open positions |
| `/portfolio/history` | Auth | Trade history |
| `/trading` | Auth | Trading terminal |
| `/trading/orders` | Auth | Open orders |
| `/wallet` | Auth | Wallet overview |
| `/wallet/deposit` | Auth | Deposit request |
| `/wallet/withdraw` | Auth | Withdrawal request |
| `/wallet/transactions` | Auth | Transaction history |
| `/settings` | Auth | General settings |
| `/settings/security` | Auth | Security settings |
| `/referral` | Auth | Referral program |
| `/admin/dashboard` | Admin | Admin overview |
| `/admin/users` | Admin | Manage users |
| `/admin/deposits` | Admin | Review deposits |
| `/admin/withdrawals` | Admin | Review withdrawals |
| `/admin/settings` | Admin | Global settings |
| `/admin/audit` | Admin | Audit logs |
| `/api/v1/*` | Mixed | REST API endpoints |

---

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- npm 9+

### 1. Install
```bash
cd nexvault
cp .env.example .env
# Edit .env with your database credentials and session secret
npm install
```

### 2. Build CSS
```bash
npm run build:css
```

### 3. Database Setup
```bash
npm run migrate   # Apply schema
npm run seed      # Load seed data (includes demo accounts)
```

### 4. Start
```bash
npm run dev       # Development (nodemon)
npm start         # Production
```

### 5. Demo Accounts
| Role | Email | Password |
|---|---|---|
| Admin | `admin@nexvault.io` | `Admin@NexVault2025!` |
| User | `demo@nexvault.io` | `Demo@NexVault2025!` |

> **Change all default passwords before deployment.**

---

## Docker Deployment

```bash
cp .env.example .env
# Fill in .env values

npm run docker:build
npm run docker:up

# Run migrations inside container
docker exec nexvault-app npm run migrate
docker exec nexvault-app npm run seed
```

---

## Testing

```bash
npm test                    # Run all tests
npm run lint                # ESLint
npm run check-links         # Internal link checker (requires running server)
```

---

## Architecture

```
nexvault/
├── app.js                  # Express app factory
├── server.js               # HTTP server + graceful shutdown
├── config/                 # DB pool, logger, multer
├── middleware/             # Auth, CSRF, rate limiter, error handler
├── routes/                 # Route definitions
├── controllers/            # Request handlers
├── services/               # Business logic (auth, trading, market data)
├── database/               # SQL schema, migrations, seeds
├── views/                  # EJS templates (36+ pages)
├── public/                 # Static assets (CSS, JS, uploads)
└── tests/                  # Jest unit tests
```

---

## Security Features

- ✅ CSRF protection on all forms (csurf)
- ✅ Bcrypt password hashing (12 rounds)
- ✅ Helmet security headers
- ✅ Rate limiting (global, auth, API, upload)
- ✅ Session security (httpOnly, sameSite, secure in prod)
- ✅ Input validation (express-validator)
- ✅ Admin limit: max 3 admins (DB trigger + application layer)
- ✅ Atomic balance transactions (PostgreSQL)
- ✅ Audit logging for all admin actions
- ✅ File upload restrictions (.png/.jpg/.jpeg, 5MB max, random filenames)
- ✅ SQL parameterized queries (no raw string interpolation)

---

## Final Checklist

- [x] All 36+ pages implemented
- [x] CSRF on every form
- [x] Admin limit (3 max) enforced at DB trigger + API
- [x] Bcrypt password hashing
- [x] Helmet + rate limiting
- [x] Atomic deposit/withdrawal transactions
- [x] Simulated market data via SSE
- [x] Real-time P&L tracking
- [x] Audit logging
- [x] Docker + Nginx deployment ready
- [x] ESLint + Prettier configured
- [x] Jest unit tests for critical paths
- [x] Internal link checker script
- [x] Demo disclaimer banners on all pages
- [x] Responsive design (mobile-first)
- [x] GSAP animations with cleanup
