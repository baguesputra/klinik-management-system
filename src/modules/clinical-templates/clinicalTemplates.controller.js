// src/modules/clinical-templates/clinicalTemplates.controller.js
import { ApiResponse } from '../../utils/ApiResponse.js';
import { clinicalTemplatesService } from './clinicalTemplates.service.js';

export class ClinicalTemplatesController {
  async getAll(req, res, next) {
    try {
      const templates = await clinicalTemplatesService.getAll(
        req.user.id,
        req.user.role,
        req.query
      );
      return ApiResponse.success(res, templates, 'Daftar template klinis berhasil dimuat');
    } catch (err) {
      next(err);
    }
  }

  async create(req, res, next) {
    try {
      const created = await clinicalTemplatesService.create(
        req.user.id,
        req.user.role,
        req.body
      );
      return ApiResponse.created(res, created, 'Template klinis berhasil disimpan');
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    try {
      const updated = await clinicalTemplatesService.update(
        req.params.id,
        req.user.id,
        req.user.role,
        req.body
      );
      return ApiResponse.success(res, updated, 'Template klinis berhasil diperbarui');
    } catch (err) {
      next(err);
    }
  }

  async remove(req, res, next) {
    try {
      const result = await clinicalTemplatesService.remove(
        req.params.id,
        req.user.id,
        req.user.role
      );
      return ApiResponse.success(res, result, 'Template klinis berhasil dihapus');
    } catch (err) {
      next(err);
    }
  }
}

export const clinicalTemplatesController = new ClinicalTemplatesController();
