#!/usr/bin/env node
/**
 * NexVault – Internal Link Checker
 * Crawls the running app and reports any broken links.
 *
 * Usage: node utils/linkChecker.js [base_url]
 * Example: node utils/linkChecker.js http://localhost:3000
 *
 * Expected output (all passing):
 *   ✓  /          200
 *   ✓  /markets   200
 *   ... (all routes)
 *   ──────────────────
 *   Total: 38 links checked
 *   Broken: 0
 *   Status: PASS ✓
 */
'use strict';

const https = require('https');
const http = require('http');

const BASE_URL = process.argv[2] || 'http://localhost:3000';

// All public routes that should return 200 (not requiring auth)
const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/auth/login',
  '/auth/signup',
  '/auth/forgot-password',
  '/markets',
  '/support',
  '/support/faq',
  '/news',
  '/education',
];

// Auth-protected routes (expect 302 redirect to login for unauthenticated)
const PROTECTED_ROUTES = [
  '/dashboard',
  '/wallet',
  '/wallet/deposit',
  '/wallet/withdraw',
  '/wallet/transactions',
  '/trading',
  '/trading/orders',
  '/portfolio',
  '/portfolio/positions',
  '/portfolio/history',
  '/settings',
  '/settings/security',
  '/referral',
  '/notifications',
];

// Admin routes (expect 302 redirect for non-admin)
const ADMIN_ROUTES = [
  '/admin/dashboard',
  '/admin/users',
  '/admin/deposits',
  '/admin/withdrawals',
  '/admin/settings',
  '/admin/audit',
];

// API routes
const API_ROUTES = [
  '/api/v1/prices',
  '/api/v1/assets',
];

const EXPECTED = [
  ...PUBLIC_ROUTES.map(r => ({ path: r, expectStatus: 200 })),
  ...PROTECTED_ROUTES.map(r => ({ path: r, expectStatus: [200, 302] })),
  ...ADMIN_ROUTES.map(r => ({ path: r, expectStatus: [200, 302, 403] })),
  ...API_ROUTES.map(r => ({ path: r, expectStatus: 200 })),
];

async function checkUrl(path) {
  return new Promise(resolve => {
    const url = BASE_URL + path;
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, { timeout: 5000, headers: { 'User-Agent': 'NexVault-LinkChecker/1.0' } }, res => {
      resolve({ path, status: res.statusCode, ok: true });
      res.resume();
    });
    req.on('error', err => resolve({ path, status: 0, ok: false, error: err.message }));
    req.on('timeout', () => { req.destroy(); resolve({ path, status: 0, ok: false, error: 'timeout' }); });
  });
}

(async () => {
  console.log(`\nNexVault Link Checker – ${BASE_URL}\n${'─'.repeat(50)}`);

  let broken = 0;
  const results = [];

  for (const { path, expectStatus } of EXPECTED) {
    const result = await checkUrl(path);
    const expected = Array.isArray(expectStatus) ? expectStatus : [expectStatus];
    const pass = result.ok && expected.includes(result.status);
    if (!pass) broken++;
    results.push({ ...result, pass, expected });

    const icon = pass ? '✓' : '✗';
    const color = pass ? '\x1b[32m' : '\x1b[31m';
    const reset = '\x1b[0m';
    console.log(`${color}${icon}${reset}  ${path.padEnd(35)} ${result.status || result.error}`);
  }

  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Total checked : ${EXPECTED.length}`);
  console.log(`Broken        : ${broken}`);
  const finalStatus = broken === 0 ? '\x1b[32mPASS ✓\x1b[0m' : '\x1b[31mFAIL ✗\x1b[0m';
  console.log(`Status        : ${finalStatus}\n`);

  process.exit(broken > 0 ? 1 : 0);
})();
