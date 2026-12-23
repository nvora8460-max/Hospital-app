const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/overview',
  authenticate,
  authorize('admin', 'receptionist'),
  reportController.getOverviewReport
);

router.get(
  '/patients',
  authenticate,
  authorize('admin', 'receptionist', 'doctor'),
  reportController.listPatients
);

router.get('/notifications/my', authenticate, reportController.getMyNotifications);

module.exports = router;

