'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/supportController');

router.get('/', ctrl.showEducation);

module.exports = router;
