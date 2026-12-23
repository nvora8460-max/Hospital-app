const express = require('express');
const { z } = require('zod');
const availabilityController = require('../controllers/availabilityController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const breakSchema = z.object({
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

const scheduleSchema = z.object({
  schedule: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      breaks: z.array(breakSchema).optional(),
      isActive: z.boolean().optional(),
    })
  ),
});

const leaveSchema = z.object({
  doctorId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['full-day', 'partial']).default('full-day'),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  reason: z.string().optional(),
});

router.get('/me', authenticate, authorize('doctor'), availabilityController.getDoctorAvailability);
router.put(
  '/me',
  authenticate,
  authorize('doctor'),
  validate(scheduleSchema),
  availabilityController.upsertDoctorAvailability
);

router.get('/doctor/:doctorId', availabilityController.getDoctorAvailability);
router.put(
  '/doctor/:doctorId',
  authenticate,
  authorize('admin', 'receptionist'),
  validate(scheduleSchema),
  availabilityController.upsertDoctorAvailability
);

router.post(
  '/leaves',
  authenticate,
  authorize('doctor', 'admin', 'receptionist'),
  validate(leaveSchema),
  availabilityController.addLeaveException
);
router.delete(
  '/leaves/:leaveId',
  authenticate,
  authorize('doctor', 'admin', 'receptionist'),
  availabilityController.deleteLeaveException
);

module.exports = router;

