'use strict';

const { validationResult } = require('express-validator');

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    req.session.flash = { error: errors.array().map(e => e.msg).join(', '), old: req.body };
    return res.redirect('back');
  }
  next();
};

const handleValidationJSON = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ success: false, errors: errors.array() });
  }
  next();
};

module.exports = { handleValidation, handleValidationJSON };
