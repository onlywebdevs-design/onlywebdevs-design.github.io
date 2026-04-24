'use strict';

const { body, param } = require('express-validator');

const isValidAmount = (field = 'amount', min = 0) =>
  body(field).isFloat({ min }).withMessage(`${field} must be a positive number`);

const isValidUUID = (field = 'id') =>
  param(field).isUUID().withMessage(`${field} must be a valid UUID`);

const isValidEmail = (field = 'email') =>
  body(field).isEmail().normalizeEmail().withMessage('Valid email required');

const isStrongPassword = (field = 'password') =>
  body(field).isLength({ min: 8 }).withMessage('Password must be at least 8 characters');

module.exports = { isValidAmount, isValidUUID, isValidEmail, isStrongPassword };
