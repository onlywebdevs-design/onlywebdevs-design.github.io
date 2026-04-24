'use strict';

const winston = require('winston');
const path = require('path');

const { combine, timestamp, printf, colorize, errors } = winston.format;

const logFormat = printf(({ level, message, timestamp: ts, stack, ...meta }) => {
  const base = `${ts} [${level.toUpperCase()}]: ${stack || message}`;
  return Object.keys(meta).length ? `${base} ${JSON.stringify(meta)}` : base;
});

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), errors({ stack: true }), logFormat),
  transports: [
    new winston.transports.Console({ format: combine(colorize(), timestamp({ format: 'HH:mm:ss' }), logFormat) }),
    new winston.transports.File({ filename: path.join(__dirname, '../logs/error.log'), level: 'error', maxsize: 10485760, maxFiles: 5 }),
    new winston.transports.File({ filename: path.join(__dirname, '../logs/combined.log'), maxsize: 10485760, maxFiles: 10 }),
  ],
});

const morganStream = { write: (msg) => logger.info(msg.trim()) };

module.exports = { logger, morganStream };
