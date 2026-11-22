// src/modules/appointments/appointments.routes.js
import { Router } from 'express';
import { appointmentsController } from './appointments.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import {
  validate,
  createAppointmentSchema,
  createMyAppointmentSchema,
  updateStatusSchema,
  quickCheckInSchema,
  triageSchema,
  recallAppointmentSchema,
} from './appointments.validator.js';

const router = Router();

router.use(authenticate);

// @route   GET /api/appointments/my
// @access  PASIEN
router.get(
  '/my',
  authorize('PASIEN'),
  appointmentsController.getMyAppointments.bind(appointmentsController)
);

// @route   POST /api/appointments/my
// @access  PASIEN
router.post(
  '/my',
  authorize('PASIEN'),
  validate(createMyAppointmentSchema),
  appointmentsController.createMyAppointment.bind(appointmentsController)
);

// @route   GET /api/appointments
// @access  SUPER_ADMIN, ADMIN_KLINIK, PERAWAT, DOKTER, KASIR
router.get(
  '/',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER', 'KASIR'),
  appointmentsController.getAll.bind(appointmentsController)
);

// @route   POST /api/appointments/quick-checkin
// @access  SUPER_ADMIN, ADMIN_KLINIK
router.post(
  '/quick-checkin',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK'),
  validate(quickCheckInSchema),
  appointmentsController.quickCheckIn.bind(appointmentsController)
);

// @route   GET /api/appointments/:id
// @access  SUPER_ADMIN, ADMIN_KLINIK, PERAWAT, DOKTER, KASIR, PASIEN
router.get(
  '/:id',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER', 'KASIR', 'PASIEN'),
  appointmentsController.getById.bind(appointmentsController)
);

// @route   PUT /api/appointments/:id/triage
// @access  SUPER_ADMIN, ADMIN_KLINIK, PERAWAT, DOKTER
router.put(
  '/:id/triage',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'),
  validate(triageSchema),
  appointmentsController.saveTriage.bind(appointmentsController)
);

// @route   POST /api/appointments
// @access  ADMIN_KLINIK
router.post(
  '/',
  authorize('ADMIN_KLINIK', 'SUPER_ADMIN'),
  validate(createAppointmentSchema),
  appointmentsController.create.bind(appointmentsController)
);

// @route   PATCH /api/appointments/:id/status
// @access  ADMIN_KLINIK, PERAWAT, DOKTER
router.patch(
  '/:id/status',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'),
  validate(updateStatusSchema),
  appointmentsController.updateStatus.bind(appointmentsController)
);

// @route   POST /api/appointments/:id/recall
// @access  SUPER_ADMIN, ADMIN_KLINIK, PERAWAT, DOKTER
router.post(
  '/:id/recall',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'),
  validate(recallAppointmentSchema),
  appointmentsController.recall.bind(appointmentsController)
);

// @route   DELETE /api/appointments/:id
// @access  ADMIN_KLINIK, SUPER_ADMIN, PASIEN
router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PASIEN'),
  appointmentsController.cancel.bind(appointmentsController)
);

export default router;