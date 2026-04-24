'use strict';

const express = require('express');
const router = express.Router();
const csrf = require('csurf');
const { requireAdmin } = require('../middleware/auth');
const ctrl = require('../controllers/adminController');

const csrfProtection = csrf({ cookie: false });
router.use(requireAdmin, csrfProtection);

router.get('/dashboard',              ctrl.showDashboard);
router.get('/users',                  ctrl.showUsers);
router.post('/users/:userId/status',  ctrl.updateUserStatus);
router.post('/users/:userId/role',    ctrl.updateUserRole);
router.get('/deposits',               ctrl.showDeposits);
router.post('/deposits/:depositId/approve', ctrl.approveDeposit);
router.post('/deposits/:depositId/reject',  ctrl.rejectDeposit);
router.get('/withdrawals',            ctrl.showWithdrawals);
router.post('/withdrawals/:withdrawalId/approve', ctrl.approveWithdrawal);
router.post('/withdrawals/:withdrawalId/reject',  ctrl.rejectWithdrawal);
router.get('/settings',               ctrl.showSettings);
router.post('/settings',              ctrl.updateSetting);
router.get('/audit',                  ctrl.showAuditLogs);

module.exports = router;
