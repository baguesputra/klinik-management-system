// src/modules/integrations/integrations.routes.js
import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { integrationsController } from './integrations.controller.js';
import {
  validate,
  validateParams,
  providerParamSchema,
  uuidParamSchema,
  updateConfigSchema,
  createPoliSchema,
  updatePoliSchema,
  lookupPatientNikSchema,
  lookupPractitionerNikSchema,
  checkPesertaSchema,
  antreanAmbilSchema,
  antreanBatalSchema,
  syncPrescriptionStageSchema,
} from './integrations.validator.js';

const router = Router();

router.use(authenticate);

// ── Configs, Health & Summary ───────────────────────────
router.get(
  '/config',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK'),
  integrationsController.getConfigs.bind(integrationsController)
);

router.patch(
  '/config/:provider',
  authorize('SUPER_ADMIN'),
  validateParams(providerParamSchema),
  validate(updateConfigSchema),
  integrationsController.updateConfig.bind(integrationsController)
);

router.post(
  '/test/:provider',
  authorize('SUPER_ADMIN'),
  validateParams(providerParamSchema),
  integrationsController.testConnection.bind(integrationsController)
);

router.get(
  '/summary',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK'),
  integrationsController.getSummary.bind(integrationsController)
);

// ── Sync Logs & Retry ───────────────────────────────────
router.get(
  '/logs',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK'),
  integrationsController.getLogs.bind(integrationsController)
);

router.post(
  '/logs/:id/retry',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK'),
  validateParams(uuidParamSchema),
  integrationsController.retryLog.bind(integrationsController)
);

// ── Poli Management ─────────────────────────────────────
router.get(
  '/polis',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER', 'APOTEKER', 'KASIR', 'PASIEN'),
  integrationsController.getPolis.bind(integrationsController)
);

router.post(
  '/polis',
  authorize('SUPER_ADMIN'),
  validate(createPoliSchema),
  integrationsController.createPoli.bind(integrationsController)
);

router.patch(
  '/polis/:id',
  authorize('SUPER_ADMIN'),
  validateParams(uuidParamSchema),
  validate(updatePoliSchema),
  integrationsController.updatePoli.bind(integrationsController)
);

router.delete(
  '/polis/:id',
  authorize('SUPER_ADMIN'),
  validateParams(uuidParamSchema),
  integrationsController.deletePoli.bind(integrationsController)
);

// ── Reference Catalogs ──────────────────────────────────
router.get(
  '/references/icd10',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'APOTEKER'),
  integrationsController.searchIcd10Ref.bind(integrationsController)
);

router.get(
  '/references/kfa',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'APOTEKER'),
  integrationsController.searchKfaRef.bind(integrationsController)
);

router.get(
  '/references/pcare',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'APOTEKER'),
  integrationsController.getPcareReferences.bind(integrationsController)
);

// ── SATUSEHAT Lookup & Manual Sync ──────────────────────
router.post(
  '/satusehat/lookup-patient',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'),
  validate(lookupPatientNikSchema),
  integrationsController.lookupPatient.bind(integrationsController)
);

router.post(
  '/satusehat/lookup-practitioner',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK'),
  validate(lookupPractitionerNikSchema),
  integrationsController.lookupPractitioner.bind(integrationsController)
);

router.post(
  '/satusehat/sync/encounter/:appointmentId',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'),
  integrationsController.syncEncounter.bind(integrationsController)
);

router.post(
  '/satusehat/sync/medical-record/:recordId',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'),
  integrationsController.syncMedicalRecord.bind(integrationsController)
);

router.post(
  '/satusehat/sync/prescription/:prescriptionId',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'APOTEKER'),
  validate(syncPrescriptionStageSchema),
  integrationsController.syncPrescription.bind(integrationsController)
);

// ── BPJS PCare & Antrean FKTP ───────────────────────────
router.post(
  '/bpjs/peserta',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER', 'KASIR'),
  validate(checkPesertaSchema),
  integrationsController.checkPeserta.bind(integrationsController)
);

router.post(
  '/bpjs/sync/pendaftaran/:appointmentId',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'),
  integrationsController.syncPendaftaran.bind(integrationsController)
);

router.post(
  '/bpjs/sync/kunjungan/:recordId',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'),
  integrationsController.syncKunjungan.bind(integrationsController)
);

router.get(
  '/bpjs/antrean/status',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'PASIEN'),
  integrationsController.getStatusAntrean.bind(integrationsController)
);

router.post(
  '/bpjs/antrean/ambil',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PASIEN'),
  validate(antreanAmbilSchema),
  integrationsController.ambilAntrean.bind(integrationsController)
);

router.post(
  '/bpjs/antrean/batal',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'PASIEN'),
  validate(antreanBatalSchema),
  integrationsController.batalAntrean.bind(integrationsController)
);

export default router;
