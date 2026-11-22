// src/modules/clinical-templates/clinicalTemplates.routes.js
import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { clinicalTemplatesController } from './clinicalTemplates.controller.js';
import {
  validate,
  createClinicalTemplateSchema,
  updateClinicalTemplateSchema,
} from './clinicalTemplates.validator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'),
  clinicalTemplatesController.getAll.bind(clinicalTemplatesController)
);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'DOKTER'),
  validate(createClinicalTemplateSchema),
  clinicalTemplatesController.create.bind(clinicalTemplatesController)
);

router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'DOKTER'),
  validate(updateClinicalTemplateSchema),
  clinicalTemplatesController.update.bind(clinicalTemplatesController)
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'DOKTER'),
  clinicalTemplatesController.remove.bind(clinicalTemplatesController)
);

export default router;
