const express = require('express');
const { z } = require('zod');
const prescriptionController = require('../controllers/prescriptionController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createPrescriptionSchema = z.object({
  appointmentId: z.string().min(1),
  diagnosis: z.string().min(2).max(1000),
  vitals: z
    .object({
      bloodPressure: z.string().optional(),
      temperature: z.string().optional(),
      pulse: z.string().optional(),
      weight: z.string().optional(),
    })
    .optional(),
  medicines: z
    .array(
      z.object({
        name: z.string().min(1),
        dosage: z.string().min(1),
        frequency: z.string().min(1),
        duration: z.string().min(1),
        instructions: z.string().optional(),
      })
    )
    .min(1),
  notes: z.string().optional(),
  followUpDate: z.string().optional(),
});

router.post(
  '/',
  authenticate,
  authorize('doctor'),
  validate(createPrescriptionSchema),
  prescriptionController.createPrescription
);
router.get('/my', authenticate, authorize('patient'), prescriptionController.getMyPrescriptions);
router.get(
  '/patient/:patientId',
  authenticate,
  authorize('doctor', 'admin', 'receptionist'),
  prescriptionController.getPatientMedicalHistory
);
router.get('/:id', authenticate, prescriptionController.getPrescriptionById);
router.get('/:id/pdf', authenticate, prescriptionController.downloadPrescriptionPdf);

module.exports = router;

