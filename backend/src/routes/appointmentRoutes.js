const express = require('express');
const { z } = require('zod');
const appointmentController = require('../controllers/appointmentController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const bookSchema = z.object({
  doctorId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reason: z.string().max(500).optional(),
  tzOffsetMinutes: z.coerce.number().optional(),
});

const walkInSchema = bookSchema.extend({
  patientId: z.string().optional(),
  patient: z
    .object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
    })
    .optional(),
});

const rescheduleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reason: z.string().max(500).optional(),
  tzOffsetMinutes: z.coerce.number().optional(),
});

const statusSchema = z.object({
  status: z.enum(['confirmed', 'completed', 'no-show']),
});

router.post(
  '/',
  authenticate,
  authorize('patient', 'admin', 'receptionist'),
  validate(bookSchema),
  appointmentController.createAppointment
);

router.post(
  '/walk-in',
  authenticate,
  authorize('admin', 'receptionist'),
  validate(walkInSchema),
  appointmentController.createWalkInAppointment
);

router.get('/my', authenticate, authorize('patient'), appointmentController.getMyAppointments);
router.get(
  '/doctor/schedule',
  authenticate,
  authorize('doctor'),
  appointmentController.getDoctorSchedule
);
router.get(
  '/',
  authenticate,
  authorize('admin', 'receptionist'),
  appointmentController.listAllAppointments
);

router.patch('/:id/cancel', authenticate, appointmentController.cancelAppointment);
router.patch(
  '/:id/reschedule',
  authenticate,
  authorize('patient', 'admin', 'receptionist'),
  validate(rescheduleSchema),
  appointmentController.rescheduleAppointment
);
router.patch(
  '/:id/status',
  authenticate,
  authorize('doctor', 'admin', 'receptionist'),
  validate(statusSchema),
  appointmentController.updateAppointmentStatus
);

module.exports = router;

