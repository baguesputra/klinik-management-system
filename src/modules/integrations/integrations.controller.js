// src/modules/integrations/integrations.controller.js
import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { integrationsService } from './integrations.service.js';
import { satusehatService } from './satusehat.service.js';
import { bpjsService } from './bpjs.service.js';
import {
  PCARE_DISCHARGE_STATUSES,
  PCARE_REFERRAL_FACILITIES,
  PCARE_REFERRAL_POLIS,
  searchIcd10,
  searchKfa,
} from './referenceData.js';

export class IntegrationsController {
  async getConfigs(req, res, next) {
    try {
      const configs = await integrationsService.getConfigs();
      return ApiResponse.success(res, configs, 'Konfigurasi integrasi berhasil dimuat');
    } catch (err) {
      next(err);
    }
  }

  async updateConfig(req, res, next) {
    try {
      const updated = await integrationsService.updateConfig(req.params.provider, req.body);
      return ApiResponse.success(
        res,
        updated,
        `Konfigurasi ${req.params.provider} berhasil diperbarui`
      );
    } catch (err) {
      next(err);
    }
  }

  async testConnection(req, res, next) {
    try {
      const result =
        req.params.provider === 'SATUSEHAT'
          ? await satusehatService.testConnection()
          : await bpjsService.testConnection();
      return ApiResponse.success(res, result, 'Tes koneksi selesai');
    } catch (err) {
      next(err);
    }
  }

  async getSummary(req, res, next) {
    try {
      const summary = await integrationsService.getSummary();
      return ApiResponse.success(res, summary, 'Ringkasan integrasi berhasil dimuat');
    } catch (err) {
      next(err);
    }
  }

  async getLogs(req, res, next) {
    try {
      const { logs, pagination } = await integrationsService.getLogs(req.query);
      return ApiResponse.paginated(res, logs, pagination, 'Log integrasi berhasil dimuat');
    } catch (err) {
      next(err);
    }
  }

  async retryLog(req, res, next) {
    try {
      const result = await integrationsService.retryLog(req.params.id);
      return ApiResponse.success(res, result, 'Retry sinkronisasi berhasil dijalankan');
    } catch (err) {
      next(err);
    }
  }

  // ── Poli ──────────────────────────────────────────────
  async getPolis(req, res, next) {
    try {
      const polis = await integrationsService.getPolis();
      return ApiResponse.success(res, polis, 'Daftar poli berhasil dimuat');
    } catch (err) {
      next(err);
    }
  }

  async createPoli(req, res, next) {
    try {
      const poli = await integrationsService.createPoli(req.body);
      return ApiResponse.created(res, poli, 'Poli berhasil ditambahkan');
    } catch (err) {
      next(err);
    }
  }

  async updatePoli(req, res, next) {
    try {
      const poli = await integrationsService.updatePoli(req.params.id, req.body);
      return ApiResponse.success(res, poli, 'Poli berhasil diperbarui');
    } catch (err) {
      next(err);
    }
  }

  async deletePoli(req, res, next) {
    try {
      const result = await integrationsService.deletePoli(req.params.id);
      return ApiResponse.success(res, result, 'Poli berhasil dihapus');
    } catch (err) {
      next(err);
    }
  }

  // ── Reference Catalogs ────────────────────────────────
  async searchIcd10Ref(req, res, next) {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const items = searchIcd10(req.query.q || '', limit);
      return ApiResponse.success(res, items);
    } catch (err) {
      next(err);
    }
  }

  async searchKfaRef(req, res, next) {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const items = searchKfa(req.query.q || '', limit);
      return ApiResponse.success(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getPcareReferences(req, res, next) {
    try {
      return ApiResponse.success(res, {
        dischargeStatuses: PCARE_DISCHARGE_STATUSES,
        referralFacilities: PCARE_REFERRAL_FACILITIES,
        referralPolis: PCARE_REFERRAL_POLIS,
      });
    } catch (err) {
      next(err);
    }
  }

  // ── SATUSEHAT Manual Triggers ─────────────────────────
  async lookupPatient(req, res, next) {
    try {
      const result = await satusehatService.lookupPatientByNik(
        req.body.nik,
        req.body.patientId || null
      );
      return ApiResponse.success(res, result, 'Lookup pasien SATUSEHAT berhasil');
    } catch (err) {
      next(err);
    }
  }

  async lookupPractitioner(req, res, next) {
    try {
      const result = await satusehatService.lookupPractitionerByNik(
        req.body.nik,
        req.body.doctorId || null
      );
      return ApiResponse.success(res, result, 'Lookup tenaga kesehatan SATUSEHAT berhasil');
    } catch (err) {
      next(err);
    }
  }

  async syncEncounter(req, res, next) {
    try {
      const result = await satusehatService.syncEncounter(req.params.appointmentId);
      if (!result) {
        throw ApiError.badRequest('Integrasi SATUSEHAT sedang dinonaktifkan.');
      }
      return ApiResponse.success(
        res,
        result,
        result.ok
          ? 'Encounter SATUSEHAT berhasil disinkronkan'
          : result.error || 'Sinkronisasi Encounter gagal'
      );
    } catch (err) {
      next(err);
    }
  }

  async syncMedicalRecord(req, res, next) {
    try {
      const result = await satusehatService.syncClinicalRecord(req.params.recordId);
      if (!result) {
        throw ApiError.badRequest('Integrasi SATUSEHAT sedang dinonaktifkan.');
      }
      return ApiResponse.success(
        res,
        result,
        result.ok
          ? 'Condition & Observation SATUSEHAT berhasil disinkronkan'
          : result.error || 'Sinkronisasi data klinis gagal'
      );
    } catch (err) {
      next(err);
    }
  }

  async syncPrescription(req, res, next) {
    try {
      const stage = req.body?.stage || 'REQUEST';
      const result = await satusehatService.syncPrescription(
        req.params.prescriptionId,
        stage
      );
      if (!result) {
        throw ApiError.badRequest('Integrasi SATUSEHAT sedang dinonaktifkan.');
      }
      return ApiResponse.success(
        res,
        result,
        result.ok
          ? `Resep (${stage}) SATUSEHAT berhasil disinkronkan`
          : result.error || 'Sinkronisasi resep gagal'
      );
    } catch (err) {
      next(err);
    }
  }

  // ── BPJS PCare & Antrean Online FKTP ──────────────────
  async checkPeserta(req, res, next) {
    try {
      const result = await bpjsService.checkPeserta(req.body);
      return ApiResponse.success(res, result, 'Cek kepesertaan BPJS selesai');
    } catch (err) {
      next(err);
    }
  }

  async syncPendaftaran(req, res, next) {
    try {
      const result = await bpjsService.pushPendaftaran(req.params.appointmentId);
      if (!result) {
        throw ApiError.badRequest('Integrasi BPJS PCare sedang dinonaktifkan.');
      }
      return ApiResponse.success(
        res,
        result,
        result.ok
          ? 'Pendaftaran PCare berhasil dikirim'
          : result.error || 'Kirim pendaftaran PCare gagal'
      );
    } catch (err) {
      next(err);
    }
  }

  async syncKunjungan(req, res, next) {
    try {
      const result = await bpjsService.pushKunjungan(req.params.recordId);
      if (!result) {
        throw ApiError.badRequest('Integrasi BPJS PCare sedang dinonaktifkan.');
      }
      return ApiResponse.success(
        res,
        result,
        result.ok
          ? 'Data Kunjungan PCare berhasil dikirim'
          : result.error || 'Kirim kunjungan PCare gagal'
      );
    } catch (err) {
      next(err);
    }
  }

  async getStatusAntrean(req, res, next) {
    try {
      const result = await bpjsService.getStatusAntrean({
        poliId: req.query.poliId,
        date: req.query.date,
      });
      return ApiResponse.success(res, result, 'Status antrean FKTP berhasil dimuat');
    } catch (err) {
      next(err);
    }
  }

  async ambilAntrean(req, res, next) {
    try {
      let payload = { ...req.body };

      if (req.user.role === 'PASIEN') {
        const ownPatient = await prisma.patient.findUnique({
          where: { userId: req.user.id },
        });
        if (!ownPatient) {
          throw ApiError.notFound('Profil pasien belum dilengkapi.');
        }
        if (payload.patientId && payload.patientId !== ownPatient.id) {
          throw ApiError.forbidden('Tidak boleh mengambil antrean untuk pasien lain.');
        }
        payload.patientId = ownPatient.id;
        if (!payload.nik && ownPatient.nik) payload.nik = ownPatient.nik;
        if (!payload.bpjsNo && ownPatient.bpjsNo) payload.bpjsNo = ownPatient.bpjsNo;
      }

      const result = await bpjsService.ambilAntreanMobileJkn(payload);
      return ApiResponse.created(res, result, 'Booking antrean Mobile JKN berhasil');
    } catch (err) {
      next(err);
    }
  }

  async batalAntrean(req, res, next) {
    try {
      if (req.user.role === 'PASIEN') {
        const ownPatient = await prisma.patient.findUnique({
          where: { userId: req.user.id },
        });
        const appt = await prisma.appointment.findUnique({
          where: { bookingCode: req.body.bookingCode },
        });
        if (appt && ownPatient && appt.patientId !== ownPatient.id) {
          throw ApiError.forbidden('Tidak boleh membatalkan booking pasien lain.');
        }
      }

      const updated = await bpjsService.batalAntreanMobileJkn(req.body);
      return ApiResponse.success(res, updated, 'Booking antrean Mobile JKN dibatalkan');
    } catch (err) {
      next(err);
    }
  }
}

export const integrationsController = new IntegrationsController();
