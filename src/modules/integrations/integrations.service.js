// src/modules/integrations/integrations.service.js
import { prisma } from '../../config/database.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import { satusehatService } from './satusehat.service.js';
import { bpjsService } from './bpjs.service.js';

const maskSecret = (value) => {
  if (!value) return null;
  if (value.length <= 4) return '••••';
  return `${'•'.repeat(8)}${value.slice(-4)}`;
};

const serializeConfig = (config) => ({
  id: config.id,
  provider: config.provider,
  mode: config.mode,
  isEnabled: config.isEnabled,
  autoSync: config.autoSync,
  baseUrl: config.baseUrl,
  organizationId: config.organizationId,
  clientId: config.clientId,
  hasClientSecret: Boolean(config.clientSecret),
  clientSecretMasked: maskSecret(config.clientSecret),
  userKey: config.userKey,
  username: config.username,
  hasPassword: Boolean(config.password),
  passwordMasked: maskSecret(config.password),
  kdAplikasi: config.kdAplikasi,
  metadata: config.metadata || {},
  createdAt: config.createdAt,
  updatedAt: config.updatedAt,
});

const emptyToNull = (val) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = typeof val === 'string' ? val.trim() : val;
  return trimmed === '' ? null : trimmed;
};

export class IntegrationsService {
  async ensureDefaultData() {
    await Promise.all([
      satusehatService.getOrInitConfig(),
      bpjsService.getOrInitConfig(),
    ]);
  }

  async getConfigs() {
    await this.ensureDefaultData();
    const configs = await prisma.integrationConfig.findMany({
      orderBy: { provider: 'asc' },
    });
    return configs.map(serializeConfig);
  }

  async updateConfig(provider, data) {
    await this.ensureDefaultData();
    const existing = await prisma.integrationConfig.findUnique({
      where: { provider },
    });
    if (!existing) {
      throw ApiError.notFound(`Konfigurasi provider ${provider} tidak ditemukan.`);
    }

    const updateData = {};
    if (data.mode !== undefined) updateData.mode = data.mode;
    if (data.isEnabled !== undefined) updateData.isEnabled = data.isEnabled;
    if (data.autoSync !== undefined) updateData.autoSync = data.autoSync;
    if (data.baseUrl !== undefined) updateData.baseUrl = emptyToNull(data.baseUrl);
    if (data.organizationId !== undefined) updateData.organizationId = emptyToNull(data.organizationId);
    if (data.clientId !== undefined) updateData.clientId = emptyToNull(data.clientId);
    if (data.userKey !== undefined) updateData.userKey = emptyToNull(data.userKey);
    if (data.username !== undefined) updateData.username = emptyToNull(data.username);
    if (data.kdAplikasi !== undefined) updateData.kdAplikasi = emptyToNull(data.kdAplikasi);

    // Hanya perbarui rahasia jika user mengirim nilai baru yang tidak kosong
    if (typeof data.clientSecret === 'string' && data.clientSecret.trim() !== '') {
      updateData.clientSecret = data.clientSecret.trim();
    }
    if (typeof data.password === 'string' && data.password.trim() !== '') {
      updateData.password = data.password.trim();
    }

    if (data.metadata !== undefined && data.metadata !== null) {
      updateData.metadata = {
        ...(typeof existing.metadata === 'object' && existing.metadata ? existing.metadata : {}),
        ...data.metadata,
      };
    }

    const updated = await prisma.integrationConfig.update({
      where: { provider },
      data: updateData,
    });

    return serializeConfig(updated);
  }

  async getSummary() {
    await this.ensureDefaultData();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      configs,
      totalLogs,
      successLogs,
      failedLogs,
      todaySuccessLogs,
      todayFailedLogs,
      patientsTotal,
      patientsWithNik,
      patientsWithIhs,
      patientsWithBpjs,
      doctorsTotal,
      doctorsWithNik,
      doctorsWithIhs,
      doctorsWithPoli,
      medicinesTotal,
      medicinesWithKfa,
      polisCount,
      appointmentsTotal,
      appointmentsBpjs,
      appointmentsSyncedEncounter,
      appointmentsSyncedPcare,
      recentFailedLogs,
    ] = await Promise.all([
      prisma.integrationConfig.findMany({ orderBy: { provider: 'asc' } }),
      prisma.integrationSyncLog.count(),
      prisma.integrationSyncLog.count({ where: { status: 'SUCCESS' } }),
      prisma.integrationSyncLog.count({ where: { status: 'FAILED' } }),
      prisma.integrationSyncLog.count({
        where: { status: 'SUCCESS', createdAt: { gte: startOfToday } },
      }),
      prisma.integrationSyncLog.count({
        where: { status: 'FAILED', createdAt: { gte: startOfToday } },
      }),
      prisma.patient.count(),
      prisma.patient.count({ where: { nik: { not: null } } }),
      prisma.patient.count({ where: { satusehatPatientId: { not: null } } }),
      prisma.patient.count({ where: { bpjsNo: { not: null } } }),
      prisma.doctor.count(),
      prisma.doctor.count({ where: { nik: { not: null } } }),
      prisma.doctor.count({ where: { satusehatPractitionerId: { not: null } } }),
      prisma.doctor.count({ where: { poliId: { not: null } } }),
      prisma.medicine.count({ where: { isActive: true } }),
      prisma.medicine.count({ where: { isActive: true, kfaCode: { not: null } } }),
      prisma.poli.count({ where: { isActive: true } }),
      prisma.appointment.count(),
      prisma.appointment.count({ where: { isBpjs: true } }),
      prisma.appointment.count({ where: { satusehatEncounterId: { not: null } } }),
      prisma.appointment.count({ where: { pcareVisitNo: { not: null } } }),
      prisma.integrationSyncLog.findMany({
        where: { status: 'FAILED' },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    return {
      configs: configs.map(serializeConfig),
      syncStats: {
        totalLogs,
        successLogs,
        failedLogs,
        todaySuccessLogs,
        todayFailedLogs,
      },
      readiness: {
        patientsTotal,
        patientsWithNik,
        patientsWithIhs,
        patientsWithBpjs,
        doctorsTotal,
        doctorsWithNik,
        doctorsWithIhs,
        doctorsWithPoli,
        medicinesTotal,
        medicinesWithKfa,
        polisCount,
        appointmentsTotal,
        appointmentsBpjs,
        appointmentsSyncedEncounter,
        appointmentsSyncedPcare,
      },
      recentFailedLogs,
    };
  }

  async getLogs(query) {
    const { page, limit, skip } = getPagination(query);
    const { provider, status, resourceType, entityType, search } = query;

    const where = {
      ...(provider && { provider }),
      ...(status && { status }),
      ...(resourceType && { resourceType: { contains: resourceType, mode: 'insensitive' } }),
      ...(entityType && { entityType }),
      ...(search && {
        OR: [
          { externalId: { contains: search, mode: 'insensitive' } },
          { entityId: { contains: search, mode: 'insensitive' } },
          { resourceType: { contains: search, mode: 'insensitive' } },
          { action: { contains: search, mode: 'insensitive' } },
          { errorMessage: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [logs, total] = await Promise.all([
      prisma.integrationSyncLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.integrationSyncLog.count({ where }),
    ]);

    return { logs, pagination: buildPaginationMeta(total, page, limit) };
  }

  async retryLog(logId) {
    const log = await prisma.integrationSyncLog.findUnique({ where: { id: logId } });
    if (!log) {
      throw ApiError.notFound('Log sinkronisasi tidak ditemukan.');
    }

    let result;
    if (log.provider === 'SATUSEHAT') {
      if (log.resourceType === 'Organization' || log.entityType === 'IntegrationConfig') {
        result = await satusehatService.testConnection();
      } else if (log.entityType === 'Patient' && log.entityId) {
        const patient = await prisma.patient.findUnique({ where: { id: log.entityId } });
        if (!patient?.nik) {
          throw ApiError.badRequest('Pasien belum memiliki NIK 16 digit untuk retry lookup SATUSEHAT.');
        }
        result = await satusehatService.lookupPatientByNik(patient.nik, patient.id);
      } else if (log.entityType === 'Doctor' && log.entityId) {
        const doctor = await prisma.doctor.findUnique({ where: { id: log.entityId } });
        if (!doctor?.nik) {
          throw ApiError.badRequest('Dokter belum memiliki NIK 16 digit untuk retry lookup SATUSEHAT.');
        }
        result = await satusehatService.lookupPractitionerByNik(doctor.nik, doctor.id);
      } else if ((log.entityType === 'Appointment' || log.resourceType === 'Encounter') && log.entityId) {
        result = await satusehatService.syncEncounter(log.entityId);
      } else if (log.entityType === 'MedicalRecord' && log.entityId) {
        result = await satusehatService.syncClinicalRecord(log.entityId);
      } else if (log.entityType === 'Prescription' && log.entityId) {
        const stage =
          log.resourceType === 'MedicationDispense' || log.action === 'DISPENSE'
            ? 'DISPENSE'
            : 'REQUEST';
        result = await satusehatService.syncPrescription(log.entityId, stage);
      } else {
        throw ApiError.badRequest('Log SATUSEHAT ini tidak mendukung retry otomatis.');
      }
    } else if (log.provider === 'BPJS_PCARE') {
      if (log.resourceType === 'PCare.Poli' || log.entityType === 'IntegrationConfig') {
        result = await bpjsService.testConnection();
      } else if ((log.entityType === 'Patient' || log.resourceType === 'PCare.Peserta') && log.entityId) {
        const patient = await prisma.patient.findUnique({ where: { id: log.entityId } });
        if (!patient) throw ApiError.notFound('Data pasien tidak ditemukan.');
        result = await bpjsService.checkPeserta({
          nik: patient.nik,
          bpjsNo: patient.bpjsNo,
          patientId: patient.id,
        });
      } else if (log.resourceType === 'PCare.Pendaftaran' && log.entityId) {
        result = await bpjsService.pushPendaftaran(log.entityId);
      } else if ((log.resourceType === 'PCare.Kunjungan' || log.entityType === 'MedicalRecord') && log.entityId) {
        result = await bpjsService.pushKunjungan(log.entityId);
      } else {
        throw ApiError.badRequest('Log BPJS ini tidak mendukung retry otomatis.');
      }
    } else {
      throw ApiError.badRequest(`Provider ${log.provider} tidak dikenal.`);
    }

    return { retriedLogId: logId, result };
  }

  // ── Poli Management ───────────────────────────────────
  async getPolis() {
    return prisma.poli.findMany({
      include: {
        _count: { select: { doctors: true, appointments: true } },
      },
      orderBy: { code: 'asc' },
    });
  }

  async createPoli(data) {
    const code = data.code.trim().toUpperCase();
    const existing = await prisma.poli.findUnique({ where: { code } });
    if (existing) {
      throw ApiError.conflict(`Kode poli "${code}" sudah terdaftar.`);
    }

    return prisma.poli.create({
      data: {
        code,
        name: data.name.trim(),
        bpjsPoliCode: emptyToNull(data.bpjsPoliCode),
        satusehatLocationId: emptyToNull(data.satusehatLocationId),
        isActive: data.isActive ?? true,
      },
      include: {
        _count: { select: { doctors: true, appointments: true } },
      },
    });
  }

  async updatePoli(id, data) {
    const existing = await prisma.poli.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Poli tidak ditemukan.');

    if (data.code) {
      const code = data.code.trim().toUpperCase();
      const conflict = await prisma.poli.findFirst({
        where: { code, NOT: { id } },
      });
      if (conflict) throw ApiError.conflict(`Kode poli "${code}" sudah dipakai poli lain.`);
    }

    return prisma.poli.update({
      where: { id },
      data: {
        ...(data.code !== undefined && { code: data.code.trim().toUpperCase() }),
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.bpjsPoliCode !== undefined && { bpjsPoliCode: emptyToNull(data.bpjsPoliCode) }),
        ...(data.satusehatLocationId !== undefined && {
          satusehatLocationId: emptyToNull(data.satusehatLocationId),
        }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
      include: {
        _count: { select: { doctors: true, appointments: true } },
      },
    });
  }

  async deletePoli(id) {
    const poli = await prisma.poli.findUnique({
      where: { id },
      include: { _count: { select: { doctors: true, appointments: true } } },
    });
    if (!poli) throw ApiError.notFound('Poli tidak ditemukan.');

    if (poli._count.doctors > 0 || poli._count.appointments > 0) {
      throw ApiError.badRequest(
        'Poli masih digunakan oleh data dokter atau antrean kunjungan. Nonaktifkan saja bila tidak ingin dipakai.'
      );
    }

    await prisma.poli.delete({ where: { id } });
    return { deleted: true, id };
  }

  // ── Non-blocking Auto-Sync Helpers ────────────────────
  async triggerAutoSyncAfterAppointment(appointmentId) {
    if (process.env.NODE_ENV === 'test' || !appointmentId) return null;

    try {
      const [satusehatCfg, bpjsCfg, appointment] = await Promise.all([
        satusehatService.getOrInitConfig(),
        bpjsService.getOrInitConfig(),
        prisma.appointment.findUnique({
          where: { id: appointmentId },
          select: { id: true, isBpjs: true },
        }),
      ]);

      const tasks = [];
      if (satusehatCfg.isEnabled && satusehatCfg.autoSync) {
        tasks.push(satusehatService.syncEncounter(appointmentId));
      }
      if (bpjsCfg.isEnabled && bpjsCfg.autoSync && appointment?.isBpjs) {
        tasks.push(bpjsService.pushPendaftaran(appointmentId));
      }

      if (tasks.length > 0) {
        await Promise.allSettled(tasks);
      }
    } catch (err) {
      logger.warn(`Auto-sync appointment ${appointmentId} skipped/failed: ${err.message}`);
    }
    return null;
  }

  async triggerAutoSyncAfterMedicalRecord(medicalRecordId) {
    if (process.env.NODE_ENV === 'test' || !medicalRecordId) return null;

    try {
      const [satusehatCfg, bpjsCfg, record] = await Promise.all([
        satusehatService.getOrInitConfig(),
        bpjsService.getOrInitConfig(),
        prisma.medicalRecord.findUnique({
          where: { id: medicalRecordId },
          select: {
            id: true,
            appointment: { select: { isBpjs: true } },
          },
        }),
      ]);

      const tasks = [];
      if (satusehatCfg.isEnabled && satusehatCfg.autoSync) {
        tasks.push(satusehatService.syncClinicalRecord(medicalRecordId));
      }
      if (bpjsCfg.isEnabled && bpjsCfg.autoSync && record?.appointment?.isBpjs) {
        tasks.push(bpjsService.pushKunjungan(medicalRecordId));
      }

      if (tasks.length > 0) {
        await Promise.allSettled(tasks);
      }
    } catch (err) {
      logger.warn(`Auto-sync medicalRecord ${medicalRecordId} skipped/failed: ${err.message}`);
    }
    return null;
  }

  async triggerAutoSyncAfterPrescription(prescriptionId, stage = 'REQUEST') {
    if (process.env.NODE_ENV === 'test' || !prescriptionId) return null;

    try {
      const satusehatCfg = await satusehatService.getOrInitConfig();
      if (satusehatCfg.isEnabled && satusehatCfg.autoSync) {
        await satusehatService.syncPrescription(prescriptionId, stage);
      }
    } catch (err) {
      logger.warn(`Auto-sync prescription ${prescriptionId} (${stage}) failed: ${err.message}`);
    }
    return null;
  }
}

export const integrationsService = new IntegrationsService();
