const express = require('express');
const { z } = require('zod');
const departmentController = require('../controllers/departmentController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createDeptSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().optional(),
  icon: z.string().optional(),
});

const updateDeptSchema = createDeptSchema.partial().extend({
  isActive: z.boolean().optional(),
});

router.get('/', departmentController.listDepartments);
router.post(
  '/',
  authenticate,
  authorize('admin', 'receptionist'),
  validate(createDeptSchema),
  departmentController.createDepartment
);
router.patch(
  '/:id',
  authenticate,
  authorize('admin', 'receptionist'),
  validate(updateDeptSchema),
  departmentController.updateDepartment
);
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  departmentController.deleteDepartment
);

module.exports = router;

