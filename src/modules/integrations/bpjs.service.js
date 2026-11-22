// src/modules/integrations/bpjs.service.js
import crypto from 'crypto';
import LZString from 'lz-string';
import { prisma } from '../../config/database.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';

const DEFAULT_PCARE_URL = 'https://apijkn-dev.bpjs-kesehatan.go.id/pcare-rest-dev';

export class BpjsService {
  async getOrInitConfig() {
    let config = await prisma.integrationConfig.findUnique({
      where: { provider: 'BPJS_PCARE' },
    });

    if (!config) {
      config = await prisma.integrationConfig.create({
        data: {
          provider: 'BPJS_PCARE',
          mode: 'MOCK',
          isEnabled: true,
          autoSync: true,
          baseUrl: DEFAULT_PCARE_URL,
          kdAplikasi: '095',
          metadata: {
            faskesCode: '0112B001',
            faskesName: 'Klinik Pratama Sehat Sentosa',
          },
        },
      });
    }

    return config;
  }

  buildBpjsHeaders(config) {
    const consId = config.clientId || '';
    const secretKey = config.clientSecret || '';
    const userKey = config.userKey || '';
    const username = config.username || '';
    const password = config.password || '';
    const kdAplikasi = config.kdAplikasi || '095';

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = crypto
      .createHmac('sha256', secretKey)
      .update(`${consId}&${timestamp}`)
      .digest('base64');
    const authorization = Buffer.from(
      `${username}:${password}:${kdAplikasi}`
    ).toString('base64');

    return {
      timestamp,
      headers: {
        'X-cons-id': consId,
        'X-timestamp': timestamp,
        'X-signature': signature,
        'X-authorization': `Basic ${authorization}`,
        user_key: userKey,
        'Content-Type': 'application/json',
      },
    };
  }

  decryptBpjsResponse(encryptedStr, consId, secretKey, timestamp) {
    const keyHash = crypto
      .createHash('sha256')
      .update(`${consId}${secretKey}${timestamp}`)
      .digest();
    const iv = keyHash.subarray(0, 16);
    const decipher = crypto.createDecipheriv('aes-256-cbc', keyHash, iv);
    let decrypted = decipher.update(encryptedStr, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    const decompressed = LZString.decompressFromEncodedURIComponent(decrypted);
    return JSON.parse(decompressed);
  }

  async recordLog({
    mode,
    resourceType,
    action,
    entityType,
    entityId,
    externalId,
    status,
    httpStatus,
    requestPayload,
    responsePayload,
    errorMessage,
  }) {
    return prisma.integrationSyncLog.create({
      data: {
        provider: 'BPJS_PCARE',
        mode,
        resourceType,
        action,
        entityType,
        entityId,
        externalId,
        status,
        httpStatus,
        requestPayload,
        responsePayload,
        errorMessage,
        syncedAt: status === 'SUCCESS' ? new Date() : null,
      },
    });
  }

  async testConnection() {
    const config = await this.getOrInitConfig();
    const meta = config.metadata || {};

    if (config.mode === 'MOCK') {
      const responsePayload = {
        status: 'connected',
        mode: 'MOCK',
        faskesCode: meta.faskesCode || '0112B001',
        faskesName: meta.faskesName || 'Klinik Pratama Sehat Sentosa',
        services: ['PCare Pendaftaran', 'PCare Kunjungan', 'Antrean Online FKTP v2'],
        checkedAt: new Date().toISOString(),
      };
      const log = await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Poli',
        action: 'TEST_CONNECTION',
        entityType: 'IntegrationConfig',
        entityId: config.id,
        externalId: meta.faskesCode || '0112B001',
        status: 'SUCCESS',
        httpStatus: 200,
        requestPayload: { endpoint: '/poli/fktp/0/10' },
        responsePayload,
      });
      return { ok: true, mode: config.mode, data: responsePayload, logId: log.id };
    }

    if (!config.clientId || !config.clientSecret || !config.userKey) {
      throw ApiError.badRequest(
        'Cons ID, Secret Key, dan User Key BPJS belum dikonfigurasi.'
      );
    }

    try {
      const { timestamp, headers } = this.buildBpjsHeaders(config);
      const baseUrl = (config.baseUrl || DEFAULT_PCARE_URL).replace(/\/$/, '');
      const res = await fetch(`${baseUrl}/poli/fktp/0/10`, { headers });
      const raw = await res.json().catch(() => ({}));

      if (!res.ok || (raw.metaData && Number(raw.metaData.code) >= 400)) {
        throw new Error(raw.metaData?.message || `HTTP ${res.status}`);
      }

      const decoded =
        typeof raw.response === 'string'
          ? this.decryptBpjsResponse(
              raw.response,
              config.clientId,
              config.clientSecret,
              timestamp
            )
          : raw.response;

      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Poli',
        action: 'TEST_CONNECTION',
        entityType: 'IntegrationConfig',
        entityId: config.id,
        status: 'SUCCESS',
        httpStatus: res.status,
        requestPayload: { endpoint: '/poli/fktp/0/10' },
        responsePayload: decoded,
      });

      return { ok: true, mode: config.mode, data: decoded };
    } catch (err) {
      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Poli',
        action: 'TEST_CONNECTION',
        entityType: 'IntegrationConfig',
        entityId: config.id,
        status: 'FAILED',
        httpStatus: 502,
        requestPayload: { mode: config.mode },
        errorMessage: err.message,
      });
      throw ApiError.badRequest(`Koneksi BPJS PCare gagal: ${err.message}`);
    }
  }

  async checkPeserta({ nik, bpjsNo, patientId }) {
    const cleanNik = nik?.trim() || undefined;
    const cleanBpjs = bpjsNo?.trim() || undefined;

    if (!cleanNik && !cleanBpjs) {
      throw ApiError.badRequest('Masukkan NIK (16 digit) atau Nomor Kartu BPJS (13 digit).');
    }

    const config = await this.getOrInitConfig();
    const meta = config.metadata || {};
    let peserta = null;
    let httpStatus = 200;

    if (config.mode === 'MOCK') {
      const existingPatient = await prisma.patient.findFirst({
        where: {
          OR: [
            ...(patientId ? [{ id: patientId }] : []),
            ...(cleanNik ? [{ nik: cleanNik }] : []),
            ...(cleanBpjs ? [{ bpjsNo: cleanBpjs }] : []),
          ],
        },
        include: { user: true },
      });

      const key = cleanBpjs || cleanNik;
      const isInactive = key.endsWith('00');
      const generatedBpjs =
        cleanBpjs ||
        existingPatient?.bpjsNo ||
        `000${cleanNik.slice(-10).padStart(10, '1')}`;
      const generatedNik = cleanNik || existingPatient?.nik || '3271000000000001';

      const classes = ['Kelas I', 'Kelas II', 'Kelas III'];
      const classIdx = Number(key.slice(-1)) % 3;

      peserta = {
        noKartu: generatedBpjs,
        nik: generatedNik,
        nama: existingPatient?.user?.name || 'Peserta Simulasi JKN',
        tglLahir: existingPatient?.dateOfBirth
          ? existingPatient.dateOfBirth.toISOString().slice(0, 10)
          : '1990-05-15',
        aktif: !isInactive,
        ketAktif: isInactive
          ? 'TIDAK AKTIF (Tunggakan Premi / Non-Aktif)'
          : 'AKTIF',
        jnsKelas: {
          kode: String(classIdx + 1),
          nama: classes[classIdx],
        },
        jnsPeserta: {
          kode: '1',
          nama: 'Pekerja Penerima Upah (PPU)',
        },
        kdProviderPst: {
          kdProvider: meta.faskesCode || '0112B001',
          nmProvider: meta.faskesName || 'Klinik Pratama Sehat Sentosa',
        },
        mode: 'MOCK',
      };
    } else {
      const { timestamp, headers } = this.buildBpjsHeaders(config);
      const baseUrl = (config.baseUrl || DEFAULT_PCARE_URL).replace(/\/$/, '');
      const endpoint = cleanNik
        ? `${baseUrl}/peserta/nik/${cleanNik}`
        : `${baseUrl}/peserta/${cleanBpjs}`;
      const res = await fetch(endpoint, { headers });
      httpStatus = res.status;
      const raw = await res.json().catch(() => ({}));
      if (!res.ok || (raw.metaData && Number(raw.metaData.code) >= 400)) {
        await this.recordLog({
          mode: config.mode,
          resourceType: 'PCare.Peserta',
          action: 'CHECK_PESERTA',
          entityType: patientId ? 'Patient' : null,
          entityId: patientId,
          status: 'FAILED',
          httpStatus,
          requestPayload: { nik: cleanNik, bpjsNo: cleanBpjs },
          responsePayload: raw,
          errorMessage: raw.metaData?.message || 'Peserta tidak ditemukan',
        });
        throw ApiError.notFound(raw.metaData?.message || 'Peserta BPJS tidak ditemukan.');
      }

      peserta =
        typeof raw.response === 'string'
          ? this.decryptBpjsResponse(
              raw.response,
              config.clientId,
              config.clientSecret,
              timestamp
            )
          : raw.response;
    }

    if (patientId && peserta) {
      await prisma.patient.update({
        where: { id: patientId },
        data: {
          ...(cleanNik ? { nik: cleanNik } : {}),
          bpjsNo: peserta.noKartu,
          bpjsClass: peserta.jnsKelas?.nama || 'Kelas I',
          bpjsStatus: peserta.aktif ? 'AKTIF' : 'NONAKTIF',
          bpjsProviderName: peserta.kdProviderPst?.nmProvider || null,
        },
      });
    }

    await this.recordLog({
      mode: config.mode,
      resourceType: 'PCare.Peserta',
      action: 'CHECK_PESERTA',
      entityType: patientId ? 'Patient' : null,
      entityId: patientId,
      externalId: peserta.noKartu,
      status: 'SUCCESS',
      httpStatus,
      requestPayload: { nik: cleanNik, bpjsNo: cleanBpjs },
      responsePayload: peserta,
    });

    return peserta;
  }

  async pushPendaftaran(appointmentId) {
    const config = await this.getOrInitConfig();
    if (!config.isEnabled) return null;

    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { poli: true } },
        poli: true,
      },
    });

    if (!appointment) throw ApiError.notFound('Appointment not found');

    const bpjsNo = appointment.bpjsNo || appointment.patient.bpjsNo;
    if (!bpjsNo) {
      const msg =
        'Nomor kartu BPJS pasien belum diisi untuk pendaftaran PCare.';
      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Pendaftaran',
        action: 'CREATE_PENDAFTARAN',
        entityType: 'Appointment',
        entityId: appointment.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { appointmentId: appointment.id },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    const poliCode =
      appointment.poli?.bpjsPoliCode ||
      appointment.doctor.poli?.bpjsPoliCode ||
      '001';
    const meta = config.metadata || {};
    const payload = {
      kdProviderPeserta: meta.faskesCode || '0112B001',
      tglDaftar: new Date(appointment.date)
        .toISOString()
        .slice(0, 10)
        .split('-')
        .reverse()
        .join('-'),
      noKartu: bpjsNo,
      kdPoli: poliCode,
      keluhan: appointment.complaint || 'Konsultasi rawat jalan',
      kunjSakit: true,
      sistole: 0,
      diastole: 0,
      beratBadan: 0,
      tinggiBadan: 0,
      respRate: 20,
      lingkarPerut: 80,
      heartRate: 80,
      rujukBalik: 0,
      kdTkp: '10',
    };

    try {
      let regNo;
      let responsePayload;
      let httpStatus = 201;

      if (config.mode === 'MOCK') {
        regNo = `A${String(appointment.queueNumber).padStart(3, '0')}`;
        responsePayload = {
          response: { field: 'noUrut', message: regNo },
          metaData: { message: 'CREATED', code: 201 },
        };
      } else {
        const { headers } = this.buildBpjsHeaders(config);
        const baseUrl = (config.baseUrl || DEFAULT_PCARE_URL).replace(/\/$/, '');
        const res = await fetch(`${baseUrl}/pendaftaran`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        httpStatus = res.status;
        responsePayload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(responsePayload.metaData?.message || `HTTP ${res.status}`);
        }
        regNo = responsePayload.response?.message || `A${appointment.queueNumber}`;
      }

      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { isBpjs: true, bpjsNo, pcareRegistrationNo: regNo },
      });

      const log = await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Pendaftaran',
        action: 'CREATE_PENDAFTARAN',
        entityType: 'Appointment',
        entityId: appointment.id,
        externalId: regNo,
        status: 'SUCCESS',
        httpStatus,
        requestPayload: payload,
        responsePayload,
      });

      return { ok: true, externalId: regNo, log };
    } catch (err) {
      logger.error('BPJS pushPendaftaran failed:', err);
      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Pendaftaran',
        action: 'CREATE_PENDAFTARAN',
        entityType: 'Appointment',
        entityId: appointment.id,
        status: 'FAILED',
        httpStatus: 500,
        requestPayload: payload,
        errorMessage: err.message,
      });
      return { ok: false, error: err.message };
    }
  }

  async pushKunjungan(medicalRecordId) {
    const config = await this.getOrInitConfig();
    if (!config.isEnabled) return null;

    const record = await prisma.medicalRecord.findUnique({
      where: { id: medicalRecordId },
      include: {
        appointment: {
          include: {
            patient: true,
            doctor: { include: { poli: true } },
            poli: true,
          },
        },
      },
    });

    if (!record) throw ApiError.notFound('Medical record not found');

    const bpjsNo =
      record.appointment.bpjsNo || record.appointment.patient.bpjsNo;
    if (!bpjsNo) {
      const msg = 'Nomor kartu BPJS pasien belum diisi untuk kirim kunjungan PCare.';
      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Kunjungan',
        action: 'CREATE_KUNJUNGAN',
        entityType: 'MedicalRecord',
        entityId: record.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { medicalRecordId: record.id },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    if (!record.icd10Code) {
      const msg = 'Kode ICD-10 wajib diisi sebelum kirim kunjungan PCare.';
      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Kunjungan',
        action: 'CREATE_KUNJUNGAN',
        entityType: 'MedicalRecord',
        entityId: record.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { medicalRecordId: record.id },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    const [sistole, diastole] = (record.bloodPressure || '120/80')
      .split('/')
      .map((v) => Number(v) || 0);

    const poliCode =
      record.appointment.poli?.bpjsPoliCode ||
      record.appointment.doctor.poli?.bpjsPoliCode ||
      '001';

    const payload = {
      noKunjungan: record.appointment.pcareVisitNo || null,
      noKartu: bpjsNo,
      tglDaftar: new Date(record.appointment.date)
        .toISOString()
        .slice(0, 10)
        .split('-')
        .reverse()
        .join('-'),
      kdPoli: poliCode,
      keluhan: record.appointment.complaint || record.diagnosis,
      kdSadar: '01',
      sistole: sistole || 120,
      diastole: diastole || 80,
      beratBadan: record.weight || 60,
      tinggiBadan: record.height || 165,
      respRate: 20,
      heartRate: 80,
      suhu: record.temperature || 36.6,
      kdStatusPulang: record.dischargeStatus || '3',
      tglPulang: new Date()
        .toISOString()
        .slice(0, 10)
        .split('-')
        .reverse()
        .join('-'),
      kdDokter: record.appointment.doctor.bpjsDoctorCode || 'DR-HFIS-001',
      kdDiag1: record.icd10Code,
      kdTacc: 0,
      ...(record.dischargeStatus === '4' && record.referralFacility
        ? {
            rujukLanjut: {
              tglEstRujuk: new Date(Date.now() + 86400000)
                .toISOString()
                .slice(0, 10)
                .split('-')
                .reverse()
                .join('-'),
              kdppk: record.referralFacility,
              subSpesialis: {
                kdSubSpesialis1: record.referralPoli || 'INT',
                kdSarana: '1',
              },
              catatan: record.referralReason || 'Rujukan FKTP',
            },
          }
        : {}),
    };

    try {
      let visitNo;
      let responsePayload;
      let httpStatus = 201;

      if (config.mode === 'MOCK') {
        const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
        visitNo = `0112B001${datePart}Y${String(record.appointment.queueNumber).padStart(6, '0')}`;
        responsePayload = {
          response: [{ field: 'noKunjungan', message: visitNo }],
          metaData: { message: 'CREATED', code: 201 },
        };
      } else {
        const { headers } = this.buildBpjsHeaders(config);
        const baseUrl = (config.baseUrl || DEFAULT_PCARE_URL).replace(/\/$/, '');
        const res = await fetch(`${baseUrl}/kunjungan`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        httpStatus = res.status;
        responsePayload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(responsePayload.metaData?.message || `HTTP ${res.status}`);
        }
        visitNo = responsePayload.response?.[0]?.message || `PCARE-${Date.now()}`;
      }

      await prisma.appointment.update({
        where: { id: record.appointmentId },
        data: { pcareVisitNo: visitNo },
      });

      const log = await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Kunjungan',
        action: 'CREATE_KUNJUNGAN',
        entityType: 'MedicalRecord',
        entityId: record.id,
        externalId: visitNo,
        status: 'SUCCESS',
        httpStatus,
        requestPayload: payload,
        responsePayload,
      });

      return { ok: true, externalId: visitNo, log };
    } catch (err) {
      logger.error('BPJS pushKunjungan failed:', err);
      await this.recordLog({
        mode: config.mode,
        resourceType: 'PCare.Kunjungan',
        action: 'CREATE_KUNJUNGAN',
        entityType: 'MedicalRecord',
        entityId: record.id,
        status: 'FAILED',
        httpStatus: 500,
        requestPayload: payload,
        errorMessage: err.message,
      });
      return { ok: false, error: err.message };
    }
  }

  // ── Antrean Online FKTP (Mobile JKN Simulator & Web Service) ──
  async ambilAntreanMobileJkn({
    nik,
    bpjsNo,
    patientId,
    poliId,
    bpjsPoliCode,
    date,
    complaint,
  }) {
    const config = await this.getOrInitConfig();
    const peserta = await this.checkPeserta({ nik, bpjsNo, patientId });

    if (!peserta.aktif) {
      throw ApiError.badRequest(
        `Kartu BPJS peserta tidak aktif (${peserta.ketAktif}). Antrean Mobile JKN tidak dapat dibuat.`
      );
    }

    const poli = await prisma.poli.findFirst({
      where: {
        isActive: true,
        ...(poliId ? { id: poliId } : {}),
        ...(bpjsPoliCode ? { bpjsPoliCode } : {}),
      },
    });
    if (!poli) {
      throw ApiError.notFound('Poli tujuan tidak ditemukan atau tidak aktif.');
    }

    const patient = await prisma.patient.findFirst({
      where: {
        OR: [
          ...(patientId ? [{ id: patientId }] : []),
          ...(nik ? [{ nik }] : []),
          ...(bpjsNo ? [{ bpjsNo }] : []),
        ],
      },
      include: { user: true },
    });

    if (!patient) {
      throw ApiError.notFound(
        'Pasien belum terdaftar di database klinik. Daftarkan pasien terlebih dahulu atau pilih pasien yang ada.'
      );
    }

    let doctor = await prisma.doctor.findFirst({
      where: { poliId: poli.id, user: { isActive: true } },
      include: { user: true },
    });

    if (!doctor) {
      doctor = await prisma.doctor.findFirst({
        where: { user: { isActive: true } },
        include: { user: true },
      });
    }

    if (!doctor) {
      throw ApiError.notFound('Belum ada dokter aktif yang tersedia.');
    }

    const targetDate = date ? new Date(date) : new Date(Date.now() + 3600000);
    const dateStr = targetDate.toISOString().slice(0, 10);
    const dateStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dateEnd = new Date(`${dateStr}T23:59:59.999Z`);

    const lastQueue = await prisma.appointment.findFirst({
      where: {
        doctorId: doctor.id,
        date: { gte: dateStart, lte: dateEnd },
      },
      orderBy: { queueNumber: 'desc' },
      select: { queueNumber: true },
    });

    const queueNumber = (lastQueue?.queueNumber ?? 0) + 1;
    const bookingCode = `JKN-${dateStr.replace(/-/g, '')}-${String(queueNumber).padStart(3, '0')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: doctor.id,
        poliId: poli.id,
        date: targetDate,
        queueNumber,
        complaint: complaint || 'Pendaftaran via Mobile JKN',
        status: 'MENUNGGU',
        source: 'MOBILE_JKN',
        bookingCode,
        isBpjs: true,
        bpjsNo: peserta.noKartu,
      },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } },
        poli: true,
      },
    });

    const statusInfo = await this.getStatusAntrean({ poliId: poli.id, date: dateStr });

    await this.recordLog({
      mode: config.mode,
      resourceType: 'Antrean.Tambah',
      action: 'MOBILE_JKN_BOOKING',
      entityType: 'Appointment',
      entityId: appointment.id,
      externalId: bookingCode,
      status: 'SUCCESS',
      httpStatus: 201,
      requestPayload: {
        nomorkartu: peserta.noKartu,
        nik: peserta.nik,
        kodepoli: poli.bpjsPoliCode || poli.code,
        tanggalperiksa: dateStr,
        keluhan: appointment.complaint,
      },
      responsePayload: {
        nomorantrean: `${poli.bpjsPoliCode || 'A'}-${String(queueNumber).padStart(3, '0')}`,
        angkaantrean: queueNumber,
        kodebooking: bookingCode,
        sisaantrean: statusInfo.sisaAntrean,
        antreanpanggil: statusInfo.antreanDipanggil,
      },
    });

    return {
      appointment,
      bookingCode,
      queueNumber,
      statusInfo,
    };
  }

  async getStatusAntrean({ poliId, date }) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const dateStart = new Date(`${targetDate}T00:00:00.000Z`);
    const dateEnd = new Date(`${targetDate}T23:59:59.999Z`);

    const where = {
      ...(poliId ? { poliId } : {}),
      date: { gte: dateStart, lte: dateEnd },
      status: { not: 'DIBATALKAN' },
    };

    const list = await prisma.appointment.findMany({
      where,
      orderBy: { queueNumber: 'asc' },
      select: { queueNumber: true, status: true },
    });

    const totalAntrean = list.length;
    const sisaAntrean = list.filter((a) => a.status === 'MENUNGGU').length;
    const dipanggil = list.find((a) => a.status === 'DIPANGGIL');

    return {
      date: targetDate,
      totalAntrean,
      sisaAntrean,
      antreanDipanggil: dipanggil ? dipanggil.queueNumber : 0,
      kuotaJkn: Math.max(0, 30 - totalAntrean),
    };
  }

  async batalAntreanMobileJkn({ bookingCode, reason }) {
    const config = await this.getOrInitConfig();
    const appointment = await prisma.appointment.findUnique({
      where: { bookingCode },
    });

    if (!appointment) {
      throw ApiError.notFound('Kode booking Mobile JKN tidak ditemukan.');
    }

    if (appointment.status !== 'MENUNGGU') {
      throw ApiError.badRequest(
        `Antrean tidak dapat dibatalkan karena status saat ini ${appointment.status}.`
      );
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: 'DIBATALKAN',
        notes: reason || 'Dibatalkan via Mobile JKN',
      },
    });

    await this.recordLog({
      mode: config.mode,
      resourceType: 'Antrean.Batal',
      action: 'MOBILE_JKN_CANCEL',
      entityType: 'Appointment',
      entityId: appointment.id,
      externalId: bookingCode,
      status: 'SUCCESS',
      httpStatus: 200,
      requestPayload: { kodebooking: bookingCode, keterangan: reason },
      responsePayload: { metadata: { message: 'Ok', code: 200 } },
    });

    return updated;
  }
}

export const bpjsService = new BpjsService();
