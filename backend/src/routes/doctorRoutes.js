const express = require('express');
const { z } = require('zod');
const doctorController = require('../controllers/doctorController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createDoctorSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).optional(),
  phone: z.string().optional(),
  department: z.string().min(1),
  specialization: z.string().min(2),
  qualification: z.string().optional(),
  experience: z.coerce.number().min(0),
  fee: z.coerce.number().min(0),
  slotDuration: z.coerce.number().min(10).max(120).optional(),
  roomNumber: z.string().optional(),
  bio: z.string().optional(),
});

const updateDoctorSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().optional(),
  department: z.string().optional(),
  specialization: z.string().min(2).optional(),
  qualification: z.string().optional(),
  experience: z.coerce.number().min(0).optional(),
  fee: z.coerce.number().min(0).optional(),
  slotDuration: z.coerce.number().min(10).max(120).optional(),
  roomNumber: z.string().optional(),
  bio: z.string().optional(),
  isActive: z.boolean().optional(),
});

router.get('/', doctorController.listDoctors);
router.get('/:id', doctorController.getDoctorById);
router.get('/:id/slots', doctorController.getDoctorSlots);
router.post(
  '/',
  authenticate,
  authorize('admin', 'receptionist'),
  validate(createDoctorSchema),
  doctorController.createDoctor
);
router.patch(
  '/:id',
  authenticate,
  authorize('admin', 'receptionist', 'doctor'),
  validate(updateDoctorSchema),
  doctorController.updateDoctor
);
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  doctorController.deleteDoctor
);

module.exports = router;

