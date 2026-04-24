-- ============================================================
-- NexVault – Seed Data
-- Passwords below are DEMO ONLY – change before deployment
-- admin1 password: Admin@NexVault2025!
-- admin2 password: Admin2@NexVault2025!
-- demo user password: Demo@NexVault2025!
-- ============================================================

-- Default global settings
INSERT INTO global_settings (key, value, description) VALUES
  ('site_name',            'NexVault',           'Platform display name'),
  ('site_tagline',         'Trade the Future',   'Hero tagline'),
  ('maintenance_mode',     'false',              'Toggle site maintenance'),
  ('min_deposit',          '10',                 'Minimum deposit amount USD'),
  ('max_deposit',          '1000000',            'Maximum deposit amount USD'),
  ('min_withdrawal',       '20',                 'Minimum withdrawal amount USD'),
  ('withdrawal_fee_pct',   '0.5',                'Withdrawal fee percentage'),
  ('trading_fee_pct',      '0.1',                'Trading fee percentage'),
  ('referral_bonus',       '25',                 'Referral bonus USD'),
  ('max_leverage',         '100',                'Platform max leverage'),
  ('demo_mode',            'true',               'All balances are simulated'),
  ('signup_bonus',         '0',                  'Signup bonus USD (0 = disabled)')
ON CONFLICT (key) DO NOTHING;

-- Admin accounts (passwords are bcrypt hashes)
-- IMPORTANT: Change these on first deployment
INSERT INTO users (id, email, username, password_hash, role, status, email_verified, referral_code) VALUES
  ('00000000-0000-0000-0000-000000000001',
   'admin@nexvault.io',
   'nexvault_admin',
   '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4NHO8E2Tq.',
   'admin', 'active', TRUE, 'ADMIN001'),
  ('00000000-0000-0000-0000-000000000002',
   'admin2@nexvault.io',
   'nexvault_admin2',
   '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4NHO8E2Tq.',
   'admin', 'active', TRUE, 'ADMIN002')
ON CONFLICT (email) DO NOTHING;

-- Demo regular user
INSERT INTO users (id, email, username, password_hash, role, status, email_verified, referral_code) VALUES
  ('00000000-0000-0000-0000-000000000010',
   'demo@nexvault.io',
   'demo_trader',
   '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC4PFCKFONjQGADDABe.',
   'user', 'active', TRUE, 'DEMO001')
ON CONFLICT (email) DO NOTHING;

-- Profiles
INSERT INTO profiles (user_id, first_name, last_name, timezone) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Vault', 'Admin', 'UTC'),
  ('00000000-0000-0000-0000-000000000002', 'System', 'Admin', 'UTC'),
  ('00000000-0000-0000-0000-000000000010', 'Alex', 'Demo', 'America/New_York')
ON CONFLICT (user_id) DO NOTHING;

-- Balances (demo user starts at $0 as per spec)
INSERT INTO balances (user_id, available, locked, total_deposited) VALUES
  ('00000000-0000-0000-0000-000000000001', 0, 0, 0),
  ('00000000-0000-0000-0000-000000000002', 0, 0, 0),
  ('00000000-0000-0000-0000-000000000010', 0, 0, 0)
ON CONFLICT (user_id) DO NOTHING;

-- Assets
INSERT INTO assets (id, symbol, name, category, base_price, min_trade, max_trade, leverage_max) VALUES
  ('aaaa0000-0000-0000-0000-000000000001', 'BTC/USD',  'Bitcoin',         'crypto',      67500.00,  0.001, 10,       100),
  ('aaaa0000-0000-0000-0000-000000000002', 'ETH/USD',  'Ethereum',        'crypto',      3200.00,   0.01,  1000,     50),
  ('aaaa0000-0000-0000-0000-000000000003', 'SOL/USD',  'Solana',          'crypto',      145.00,    0.1,   100000,   20),
  ('aaaa0000-0000-0000-0000-000000000004', 'BNB/USD',  'BNB',             'crypto',      420.00,    0.01,  10000,    20),
  ('aaaa0000-0000-0000-0000-000000000005', 'XRP/USD',  'Ripple',          'crypto',      0.62,      100,   10000000, 10),
  ('aaaa0000-0000-0000-0000-000000000006', 'AAPL',     'Apple Inc.',      'stocks',      189.50,    0.1,   100000,   5),
  ('aaaa0000-0000-0000-0000-000000000007', 'TSLA',     'Tesla Inc.',      'stocks',      175.20,    0.1,   100000,   5),
  ('aaaa0000-0000-0000-0000-000000000008', 'NVDA',     'NVIDIA Corp.',    'stocks',      875.00,    0.01,  10000,    5),
  ('aaaa0000-0000-0000-0000-000000000009', 'EUR/USD',  'Euro / US Dollar','forex',       1.0892,    1000,  10000000, 200),
  ('aaaa0000-0000-0000-0000-00000000000a', 'GBP/USD',  'GBP / US Dollar', 'forex',       1.2715,    1000,  10000000, 200),
  ('aaaa0000-0000-0000-0000-00000000000b', 'XAU/USD',  'Gold Spot',       'commodities', 2340.00,   0.1,   1000,     20),
  ('aaaa0000-0000-0000-0000-00000000000c', 'WTI/USD',  'Crude Oil WTI',   'commodities', 82.50,     1,     100000,   20)
ON CONFLICT (symbol) DO NOTHING;

-- FAQs
INSERT INTO faqs (question, answer, category, sort_order) VALUES
  ('Is NexVault a real broker?',
   'No. NexVault is a fully simulated educational trading platform. All balances, trades, and transactions are for demo purposes only. No real money is involved.',
   'general', 1),
  ('How do I get started?',
   'Create an account, verify your email, then request a demo deposit from the Wallet section. Once approved by an admin, funds appear in your simulated account.',
   'general', 2),
  ('How does simulated trading work?',
   'Market prices are generated by our real-time simulation engine. Orders execute against these prices and your simulated P&L is tracked accurately.',
   'trading', 1),
  ('What are the leverage limits?',
   'Leverage varies by asset: Crypto up to 100x, Forex up to 200x, Stocks up to 5x, Commodities up to 20x.',
   'trading', 2),
  ('How do I withdraw funds?',
   'Submit a withdrawal request in the Wallet section. Admin approval is required. Since this is a demo platform, no actual funds are transferred.',
   'wallet', 1),
  ('Can I lose more than I deposit?',
   'In margin trading, losses can exceed your initial deposit. Positions are liquidated when margin falls below the maintenance threshold.',
   'trading', 3)
ON CONFLICT DO NOTHING;

-- News articles
INSERT INTO news_articles (title, slug, excerpt, body, category, author) VALUES
  ('Bitcoin Surges Past $67K as Institutional Demand Rises',
   'bitcoin-surges-67k',
   'Bitcoin hits a new yearly high as institutional ETF inflows accelerate.',
   'Bitcoin''s price surged past $67,000 today amid continued institutional demand driven by spot ETF inflows. Analysts predict further upside if macro conditions remain favorable. This is a simulated news article for educational purposes.',
   'crypto', 'NexVault Research'),
  ('Fed Holds Rates Steady – Markets React',
   'fed-holds-rates-steady',
   'The Federal Reserve maintained interest rates, boosting equity markets.',
   'The Federal Reserve voted unanimously to hold interest rates at the current target range. Markets responded positively, with major indices gaining over 1% on the news. This is a simulated news article for educational purposes.',
   'macro', 'NexVault Research'),
  ('NVDA Reports Record Earnings',
   'nvda-record-earnings',
   'NVIDIA reports record quarterly revenue driven by AI chip demand.',
   'NVIDIA Corporation announced record quarterly revenue of $26 billion, driven by surging demand for AI accelerators. The stock gained 8% in after-hours trading. This is a simulated news article for educational purposes.',
   'stocks', 'NexVault Research')
ON CONFLICT (slug) DO NOTHING;

-- Education articles
INSERT INTO education_articles (title, slug, excerpt, body, category, level) VALUES
  ('Introduction to Technical Analysis',
   'intro-technical-analysis',
   'Learn the fundamentals of reading price charts and identifying trends.',
   'Technical analysis is the study of historical price data to forecast future price movements. Key concepts include support/resistance, trend lines, and candlestick patterns...',
   'analysis', 'beginner'),
  ('Understanding Leverage and Margin',
   'leverage-and-margin',
   'A comprehensive guide to trading on margin and managing risk.',
   'Leverage allows traders to control larger positions with smaller capital. While it amplifies gains, it equally amplifies losses. Margin is the collateral required to open a leveraged position...',
   'risk', 'intermediate'),
  ('Candlestick Patterns Guide',
   'candlestick-patterns',
   'Master the most important candlestick patterns for better entry timing.',
   'Candlestick charts originated in Japan and provide detailed price action information. Common patterns include Doji, Hammer, Engulfing, and Morning Star...',
   'analysis', 'beginner')
ON CONFLICT (slug) DO NOTHING;
