'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAuth } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');
const upload = require('../config/multer');
const ctrl = require('../controllers/settingsController');

const csrfProtection = csrf({ cookie: false });
router.use(requireAuth, csrfProtection);

router.get('/',                    ctrl.showGeneral);
router.post('/profile',            ctrl.updateGeneral);
router.post('/avatar',             uploadLimiter, upload.single('avatar'), ctrl.updateAvatar);
router.get('/security',            ctrl.showSecurity);
router.post('/security/password',  ctrl.changePassword);

module.exports = router;
