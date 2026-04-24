-- ============================================================
-- NexVault – Full Database Schema
-- PostgreSQL 15+
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Roles enum ───────────────────────────────────────────────
CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE account_status AS ENUM ('active', 'suspended', 'pending_verification', 'closed');
CREATE TYPE tx_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE order_side AS ENUM ('buy', 'sell');
CREATE TYPE order_type AS ENUM ('market', 'limit', 'stop_loss', 'take_profit');
CREATE TYPE order_status AS ENUM ('open', 'filled', 'cancelled', 'rejected', 'partial');
CREATE TYPE trade_status AS ENUM ('open', 'closed');
CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');
CREATE TYPE notification_type AS ENUM ('deposit', 'withdrawal', 'trade', 'system', 'security', 'referral');

-- ── Users ────────────────────────────────────────────────────
CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email           VARCHAR(255) NOT NULL UNIQUE,
  username        VARCHAR(50)  NOT NULL UNIQUE,
  password_hash   TEXT         NOT NULL,
  role            user_role    NOT NULL DEFAULT 'user',
  status          account_status NOT NULL DEFAULT 'active',
  email_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
  two_fa_secret   TEXT,
  two_fa_enabled  BOOLEAN      NOT NULL DEFAULT FALSE,
  referral_code   VARCHAR(20)  UNIQUE,
  referred_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  last_login_at   TIMESTAMPTZ,
  login_ip        INET
);

-- Enforce maximum 3 admins via trigger
CREATE OR REPLACE FUNCTION enforce_max_admins()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.role = 'admin' AND (SELECT COUNT(*) FROM users WHERE role = 'admin') >= 3 THEN
    RAISE EXCEPTION 'Maximum of 3 admin accounts allowed';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_max_admins
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  WHEN (NEW.role = 'admin')
  EXECUTE FUNCTION enforce_max_admins();

-- ── Profiles ─────────────────────────────────────────────────
CREATE TABLE profiles (
  user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  first_name      VARCHAR(100),
  last_name       VARCHAR(100),
  phone           VARCHAR(30),
  country         VARCHAR(100),
  city            VARCHAR(100),
  timezone        VARCHAR(50) DEFAULT 'UTC',
  avatar_url      TEXT,
  bio             TEXT,
  date_of_birth   DATE,
  kyc_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_doc_url     TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Balances ─────────────────────────────────────────────────
CREATE TABLE balances (
  user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  available       NUMERIC(20,8) NOT NULL DEFAULT 0 CHECK (available >= 0),
  locked          NUMERIC(20,8) NOT NULL DEFAULT 0 CHECK (locked >= 0),
  total_deposited NUMERIC(20,8) NOT NULL DEFAULT 0,
  total_withdrawn NUMERIC(20,8) NOT NULL DEFAULT 0,
  total_pnl       NUMERIC(20,8) NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Password reset tokens ─────────────────────────────────────
CREATE TABLE password_resets (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Assets (tradeable instruments) ───────────────────────────
CREATE TABLE assets (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  symbol        VARCHAR(20) NOT NULL UNIQUE,
  name          VARCHAR(100) NOT NULL,
  category      VARCHAR(50) NOT NULL, -- crypto, forex, stocks, commodities
  base_price    NUMERIC(20,8) NOT NULL,
  min_trade     NUMERIC(20,8) NOT NULL DEFAULT 0.001,
  max_trade     NUMERIC(20,8) NOT NULL DEFAULT 1000000,
  pip_value     NUMERIC(10,6) NOT NULL DEFAULT 0.0001,
  leverage_max  INTEGER NOT NULL DEFAULT 10,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  icon_url      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Market data (simulated OHLCV) ─────────────────────────────
CREATE TABLE market_data (
  id         BIGSERIAL PRIMARY KEY,
  asset_id   UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  open       NUMERIC(20,8) NOT NULL,
  high       NUMERIC(20,8) NOT NULL,
  low        NUMERIC(20,8) NOT NULL,
  close      NUMERIC(20,8) NOT NULL,
  volume     NUMERIC(30,8) NOT NULL DEFAULT 0,
  interval   VARCHAR(10) NOT NULL DEFAULT '1m',
  ts         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(asset_id, interval, ts)
);

CREATE INDEX idx_market_data_asset_ts ON market_data(asset_id, ts DESC);

-- ── Watchlists ────────────────────────────────────────────────
CREATE TABLE watchlists (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_id   UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, asset_id)
);

-- ── Deposits ─────────────────────────────────────────────────
CREATE TABLE deposits (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount        NUMERIC(20,8) NOT NULL CHECK (amount > 0),
  currency      VARCHAR(10) NOT NULL DEFAULT 'USD',
  method        VARCHAR(50) NOT NULL,
  proof_url     TEXT,
  status        tx_status NOT NULL DEFAULT 'pending',
  admin_note    TEXT,
  reviewed_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_deposits_user ON deposits(user_id);
CREATE INDEX idx_deposits_status ON deposits(status);

-- ── Withdrawals ───────────────────────────────────────────────
CREATE TABLE withdrawals (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount        NUMERIC(20,8) NOT NULL CHECK (amount > 0),
  currency      VARCHAR(10) NOT NULL DEFAULT 'USD',
  method        VARCHAR(50) NOT NULL,
  destination   TEXT NOT NULL,
  status        tx_status NOT NULL DEFAULT 'pending',
  admin_note    TEXT,
  reviewed_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_withdrawals_user ON withdrawals(user_id);
CREATE INDEX idx_withdrawals_status ON withdrawals(status);

-- ── Orders ────────────────────────────────────────────────────
CREATE TABLE orders (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_id      UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  side          order_side NOT NULL,
  type          order_type NOT NULL DEFAULT 'market',
  quantity      NUMERIC(20,8) NOT NULL CHECK (quantity > 0),
  price         NUMERIC(20,8),
  stop_price    NUMERIC(20,8),
  filled_qty    NUMERIC(20,8) NOT NULL DEFAULT 0,
  avg_fill      NUMERIC(20,8),
  status        order_status NOT NULL DEFAULT 'open',
  leverage      INTEGER NOT NULL DEFAULT 1,
  margin_used   NUMERIC(20,8) NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at    TIMESTAMPTZ
);

CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_asset ON orders(asset_id);
CREATE INDEX idx_orders_status ON orders(status);

-- ── Trades (filled positions) ─────────────────────────────────
CREATE TABLE trades (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id      UUID REFERENCES orders(id) ON DELETE SET NULL,
  asset_id      UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  side          order_side NOT NULL,
  quantity      NUMERIC(20,8) NOT NULL,
  entry_price   NUMERIC(20,8) NOT NULL,
  exit_price    NUMERIC(20,8),
  stop_loss     NUMERIC(20,8),
  take_profit   NUMERIC(20,8),
  leverage      INTEGER NOT NULL DEFAULT 1,
  margin_used   NUMERIC(20,8) NOT NULL DEFAULT 0,
  pnl           NUMERIC(20,8),
  pnl_pct       NUMERIC(10,4),
  status        trade_status NOT NULL DEFAULT 'open',
  opened_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at     TIMESTAMPTZ,
  fee           NUMERIC(20,8) NOT NULL DEFAULT 0
);

CREATE INDEX idx_trades_user ON trades(user_id);
CREATE INDEX idx_trades_asset ON trades(asset_id);
CREATE INDEX idx_trades_status ON trades(status);

-- ── Notifications ─────────────────────────────────────────────
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        notification_type NOT NULL,
  title       VARCHAR(200) NOT NULL,
  message     TEXT NOT NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  link        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);

-- ── Support tickets ───────────────────────────────────────────
CREATE TABLE support_tickets (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject     VARCHAR(300) NOT NULL,
  category    VARCHAR(100) NOT NULL,
  status      ticket_status NOT NULL DEFAULT 'open',
  priority    VARCHAR(20) NOT NULL DEFAULT 'medium',
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ticket_messages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id   UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Referrals ─────────────────────────────────────────────────
CREATE TABLE referral_rewards (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  referrer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referee_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_amount   NUMERIC(20,8) NOT NULL DEFAULT 0,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(referee_id)
);

-- ── Global settings ───────────────────────────────────────────
CREATE TABLE global_settings (
  key         VARCHAR(100) PRIMARY KEY,
  value       TEXT NOT NULL,
  description TEXT,
  updated_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Audit logs ────────────────────────────────────────────────
CREATE TABLE audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  action      VARCHAR(200) NOT NULL,
  entity_type VARCHAR(100),
  entity_id   TEXT,
  before_val  JSONB,
  after_val   JSONB,
  ip_address  INET,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);

-- ── News/Market updates ───────────────────────────────────────
CREATE TABLE news_articles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title       VARCHAR(400) NOT NULL,
  slug        VARCHAR(400) NOT NULL UNIQUE,
  excerpt     TEXT,
  body        TEXT NOT NULL,
  category    VARCHAR(100),
  image_url   TEXT,
  author      VARCHAR(200),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Education content ─────────────────────────────────────────
CREATE TABLE education_articles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title       VARCHAR(400) NOT NULL,
  slug        VARCHAR(400) NOT NULL UNIQUE,
  excerpt     TEXT,
  body        TEXT NOT NULL,
  category    VARCHAR(100),
  level       VARCHAR(20) DEFAULT 'beginner',
  image_url   TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── FAQ ───────────────────────────────────────────────────────
CREATE TABLE faqs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  category    VARCHAR(100) NOT NULL DEFAULT 'general',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);
