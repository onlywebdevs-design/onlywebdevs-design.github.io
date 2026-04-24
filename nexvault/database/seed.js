'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'nexvault',
  user: process.env.DB_USER || 'nexvault',
  password: process.env.DB_PASSWORD,
});

(async () => {
  const client = await pool.connect();
  try {
    console.log('Running seed data...');
    const sql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
    await client.query(sql);
    console.log('Seed data applied successfully.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
})();
