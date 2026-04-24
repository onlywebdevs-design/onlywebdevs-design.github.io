'use strict';

require('dotenv').config();

const app = require('./app');
const { logger } = require('./config/logger');
const db = require('./config/database');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

(async () => {
  try {
    await db.query('SELECT 1');
    logger.info('PostgreSQL connected successfully');

    const server = app.listen(PORT, HOST, () => {
      logger.info(`NexVault running at http://${HOST}:${PORT} [${process.env.NODE_ENV || 'development'}]`);
    });

    const graceful = (signal) => {
      logger.info(`${signal} received – shutting down`);
      server.close(async () => {
        await db.end();
        logger.info('Database pool closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => graceful('SIGTERM'));
    process.on('SIGINT', () => graceful('SIGINT'));

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled rejection', { reason });
    });
  } catch (err) {
    logger.error('Startup failed', { err });
    process.exit(1);
  }
})();
