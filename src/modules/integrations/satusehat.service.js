// src/modules/integrations/satusehat.service.js
import crypto from 'crypto';
import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../config/logger.js';
import { ApiError } from '../../utils/ApiError.js';

const DEFAULT_BASE_URL = 'https://api-satusehat-stg.dto.kemkes.go.id/fhir-r4/v1';

const getAuthEndpoint = (mode) =>
  mode === 'PRODUCTION'
    ? 'https://api-satusehat.kemkes.go.id/oauth2/v1/accesstoken?grant_type=client_credentials'
    : 'https://api-satusehat-stg.dto.kemkes.go.id/oauth2/v1/accesstoken?grant_type=client_credentials';

export class SatusehatService {
  async getOrInitConfig() {
    let config = await prisma.integrationConfig.findUnique({
      where: { provider: 'SATUSEHAT' },
    });

    if (!config) {
      config = await prisma.integrationConfig.create({
        data: {
          provider: 'SATUSEHAT',
          mode: 'MOCK',
          isEnabled: true,
          autoSync: true,
          baseUrl: DEFAULT_BASE_URL,
          organizationId: 'org-sim-klinik-pratama-001',
        },
      });
    }

    return config;
  }

  async getAccessToken(config) {
    if (config.mode === 'MOCK') {
      return 'mock-satusehat-oauth-token';
    }

    if (!config.clientId || !config.clientSecret) {
      throw ApiError.badRequest(
        'Client ID dan Client Secret SATUSEHAT belum dikonfigurasi untuk mode Live/Sandbox.'
      );
    }

    const cacheKey = `satusehat:token:${config.mode}`;
    const cached = await redis.get(cacheKey);
    if (cached) return cached;

    const params = new URLSearchParams();
    params.set('client_id', config.clientId);
    params.set('client_secret', config.clientSecret);

    const response = await fetch(getAuthEndpoint(config.mode), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    const data = await response.json();
    if (!response.ok || !data.access_token) {
      throw ApiError.badRequest(
        `Gagal autentikasi SATUSEHAT: ${data.issue?.[0]?.details?.text || data.error_description || response.statusText}`
      );
    }

    const ttl = Math.max(60, Number(data.expires_in || 1400) - 60);
    await redis.setex(cacheKey, ttl, data.access_token);
    return data.access_token;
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
        provider: 'SATUSEHAT',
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

  async sendFhirResource(config, resourceType, payload) {
    if (config.mode === 'MOCK') {
      const generatedId = `sim-fhir-${resourceType.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
      return {
        httpStatus: 201,
        data: {
          ...payload,
          id: generatedId,
          meta: {
            versionId: '1',
            lastUpdated: new Date().toISOString(),
            tag: [{ code: 'SIMULATOR_MOCK', display: 'Simulasi FHIR R4 Lokal' }],
          },
        },
        externalId: generatedId,
      };
    }

    const token = await this.getAccessToken(config);
    const baseUrl = (config.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
    const res = await fetch(`${baseUrl}/${resourceType}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw Object.assign(
        new Error(
          json?.issue?.[0]?.details?.text ||
            json?.issue?.[0]?.diagnostics ||
            `SATUSEHAT HTTP ${res.status}`
        ),
        { httpStatus: res.status, responsePayload: json }
      );
    }

    return {
      httpStatus: res.status,
      data: json,
      externalId: json.id || null,
    };
  }

  async testConnection() {
    const config = await this.getOrInitConfig();

    if (config.mode === 'MOCK') {
      const responsePayload = {
        status: 'connected',
        mode: 'MOCK',
        organizationId: config.organizationId || 'org-sim-klinik-pratama-001',
        fhirVersion: 'R4 (4.0.1)',
        message: 'Simulator SATUSEHAT siap menerima resource FHIR R4.',
        checkedAt: new Date().toISOString(),
      };
      const log = await this.recordLog({
        mode: config.mode,
        resourceType: 'Organization',
        action: 'TEST_CONNECTION',
        entityType: 'IntegrationConfig',
        entityId: config.id,
        externalId: config.organizationId,
        status: 'SUCCESS',
        httpStatus: 200,
        requestPayload: { endpoint: '/fhir-r4/v1/Organization' },
        responsePayload,
      });
      return { ok: true, mode: config.mode, data: responsePayload, logId: log.id };
    }

    try {
      const token = await this.getAccessToken(config);
      const baseUrl = (config.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
      const orgId = config.organizationId || '';
      const res = await fetch(`${baseUrl}/Organization/${orgId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.issue?.[0]?.details?.text || `HTTP ${res.status}`);
      }
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Organization',
        action: 'TEST_CONNECTION',
        entityType: 'IntegrationConfig',
        entityId: config.id,
        externalId: orgId,
        status: 'SUCCESS',
        httpStatus: res.status,
        requestPayload: { endpoint: `/Organization/${orgId}` },
        responsePayload: data,
      });
      return { ok: true, mode: config.mode, data };
    } catch (err) {
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Organization',
        action: 'TEST_CONNECTION',
        entityType: 'IntegrationConfig',
        entityId: config.id,
        status: 'FAILED',
        httpStatus: 502,
        requestPayload: { mode: config.mode },
        errorMessage: err.message,
      });
      throw ApiError.badRequest(`Koneksi SATUSEHAT gagal: ${err.message}`);
    }
  }

  async lookupPatientByNik(nik, patientId = null) {
    const cleanNik = (nik || '').trim();
    if (!/^\d{16}$/.test(cleanNik)) {
      throw ApiError.badRequest('NIK pasien harus terdiri dari tepat 16 digit angka.');
    }

    const config = await this.getOrInitConfig();
    let ihsId = null;
    let responsePayload = null;
    let httpStatus = 200;

    if (config.mode === 'MOCK') {
      const hashSuffix = crypto
        .createHash('sha1')
        .update(cleanNik)
        .digest('hex')
        .slice(0, 8)
        .toUpperCase();
      ihsId = `P${hashSuffix}`;
      responsePayload = {
        resourceType: 'Bundle',
        type: 'searchset',
        total: 1,
        entry: [
          {
            resource: {
              resourceType: 'Patient',
              id: ihsId,
              identifier: [
                {
                  system: 'https://fhir.kemkes.go.id/id/nik',
                  value: cleanNik,
                },
              ],
            },
          },
        ],
      };
    } else {
      const token = await this.getAccessToken(config);
      const baseUrl = (config.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
      const url = `${baseUrl}/Patient?identifier=https://fhir.kemkes.go.id/id/nik|${cleanNik}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      httpStatus = res.status;
      responsePayload = await res.json().catch(() => ({}));
      ihsId = responsePayload?.entry?.[0]?.resource?.id || null;
      if (!res.ok || !ihsId) {
        await this.recordLog({
          mode: config.mode,
          resourceType: 'Patient',
          action: 'LOOKUP_IHS',
          entityType: patientId ? 'Patient' : null,
          entityId: patientId,
          status: 'FAILED',
          httpStatus,
          requestPayload: { nik: cleanNik },
          responsePayload,
          errorMessage: 'Pasien dengan NIK tersebut tidak ditemukan di MPI SATUSEHAT.',
        });
        throw ApiError.notFound('Data IHS pasien tidak ditemukan di SATUSEHAT.');
      }
    }

    if (patientId) {
      await prisma.patient.update({
        where: { id: patientId },
        data: { nik: cleanNik, satusehatPatientId: ihsId },
      });
    }

    await this.recordLog({
      mode: config.mode,
      resourceType: 'Patient',
      action: 'LOOKUP_IHS',
      entityType: patientId ? 'Patient' : null,
      entityId: patientId,
      externalId: ihsId,
      status: 'SUCCESS',
      httpStatus,
      requestPayload: {
        system: 'https://fhir.kemkes.go.id/id/nik',
        value: cleanNik,
      },
      responsePayload,
    });

    return { nik: cleanNik, satusehatPatientId: ihsId, mode: config.mode };
  }

  async lookupPractitionerByNik(nik, doctorId = null) {
    const cleanNik = (nik || '').trim();
    if (!/^\d{16}$/.test(cleanNik)) {
      throw ApiError.badRequest('NIK dokter harus terdiri dari tepat 16 digit angka.');
    }

    const config = await this.getOrInitConfig();
    let practitionerId = null;
    let responsePayload = null;
    let httpStatus = 200;

    if (config.mode === 'MOCK') {
      const hashSuffix = crypto
        .createHash('sha1')
        .update(cleanNik)
        .digest('hex')
        .slice(0, 8)
        .toUpperCase();
      practitionerId = `N${hashSuffix}`;
      responsePayload = {
        resourceType: 'Bundle',
        type: 'searchset',
        total: 1,
        entry: [
          {
            resource: {
              resourceType: 'Practitioner',
              id: practitionerId,
              identifier: [
                {
                  system: 'https://fhir.kemkes.go.id/id/nik',
                  value: cleanNik,
                },
              ],
            },
          },
        ],
      };
    } else {
      const token = await this.getAccessToken(config);
      const baseUrl = (config.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
      const url = `${baseUrl}/Practitioner?identifier=https://fhir.kemkes.go.id/id/nik|${cleanNik}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      httpStatus = res.status;
      responsePayload = await res.json().catch(() => ({}));
      practitionerId = responsePayload?.entry?.[0]?.resource?.id || null;
      if (!res.ok || !practitionerId) {
        await this.recordLog({
          mode: config.mode,
          resourceType: 'Practitioner',
          action: 'LOOKUP_IHS',
          entityType: doctorId ? 'Doctor' : null,
          entityId: doctorId,
          status: 'FAILED',
          httpStatus,
          requestPayload: { nik: cleanNik },
          responsePayload,
          errorMessage: 'Nakes dengan NIK tersebut tidak ditemukan di SATUSEHAT.',
        });
        throw ApiError.notFound('Data IHS tenaga medis tidak ditemukan di SATUSEHAT.');
      }
    }

    if (doctorId) {
      await prisma.doctor.update({
        where: { id: doctorId },
        data: { nik: cleanNik, satusehatPractitionerId: practitionerId },
      });
    }

    await this.recordLog({
      mode: config.mode,
      resourceType: 'Practitioner',
      action: 'LOOKUP_IHS',
      entityType: doctorId ? 'Doctor' : null,
      entityId: doctorId,
      externalId: practitionerId,
      status: 'SUCCESS',
      httpStatus,
      requestPayload: {
        system: 'https://fhir.kemkes.go.id/id/nik',
        value: cleanNik,
      },
      responsePayload,
    });

    return {
      nik: cleanNik,
      satusehatPractitionerId: practitionerId,
      mode: config.mode,
    };
  }

  buildEncounterResource(appointment, config) {
    const orgId = config.organizationId || 'org-sim-klinik-pratama-001';
    const patientIhs = appointment.patient.satusehatPatientId;
    const practitionerIhs = appointment.doctor.satusehatPractitionerId;
    const locationId =
      appointment.poli?.satusehatLocationId ||
      appointment.doctor.poli?.satusehatLocationId ||
      'loc-satusehat-poli-umum-001';
    const locationName =
      appointment.poli?.name || appointment.doctor.poli?.name || 'Poli Umum';

    const status =
      appointment.status === 'SELESAI'
        ? 'finished'
        : appointment.status === 'DIPANGGIL'
          ? 'in-progress'
          : 'arrived';

    const startTime = new Date(appointment.date).toISOString();

    return {
      resourceType: 'Encounter',
      identifier: [
        {
          system: `http://sys-ids.kemkes.go.id/encounter/${orgId}`,
          value: appointment.id,
        },
      ],
      status,
      class: {
        system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
        code: 'AMB',
        display: 'ambulatory',
      },
      subject: {
        reference: `Patient/${patientIhs}`,
        display: appointment.patient.user.name,
      },
      participant: [
        {
          type: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/v3-ParticipationType',
                  code: 'ATND',
                  display: 'attender',
                },
              ],
            },
          ],
          individual: {
            reference: `Practitioner/${practitionerIhs}`,
            display: appointment.doctor.user.name,
          },
        },
      ],
      period: {
        start: startTime,
        ...(status === 'finished' ? { end: new Date().toISOString() } : {}),
      },
      location: [
        {
          location: {
            reference: `Location/${locationId}`,
            display: locationName,
          },
        },
      ],
      statusHistory: [{ status, period: { start: startTime } }],
      serviceProvider: {
        reference: `Organization/${orgId}`,
      },
    };
  }

  buildObservationResources(medicalRecord, appointment) {
    const patientRef = `Patient/${appointment.patient.satusehatPatientId}`;
    const practitionerRef = `Practitioner/${appointment.doctor.satusehatPractitionerId}`;
    const encounterRef = `Encounter/${appointment.satusehatEncounterId}`;
    const effectiveDateTime = new Date(medicalRecord.createdAt).toISOString();
    const observations = [];

    const makeBase = (loincCode, display, value, unit, unitCode) => ({
      resourceType: 'Observation',
      status: 'final',
      category: [
        {
          coding: [
            {
              system:
                'http://terminology.hl7.org/CodeSystem/observation-category',
              code: 'vital-signs',
              display: 'Vital Signs',
            },
          ],
        },
      ],
      code: {
        coding: [
          {
            system: 'http://loinc.org',
            code: loincCode,
            display,
          },
        ],
      },
      subject: { reference: patientRef },
      encounter: { reference: encounterRef },
      effectiveDateTime,
      performer: [{ reference: practitionerRef }],
      valueQuantity: {
        value,
        unit,
        system: 'http://unitsofmeasure.org',
        code: unitCode,
      },
    });

    if (medicalRecord.bloodPressure) {
      const [sys, dia] = medicalRecord.bloodPressure.split('/').map(Number);
      if (sys > 0) {
        observations.push(
          makeBase(
            '8480-6',
            'Systolic blood pressure',
            sys,
            'mm[Hg]',
            'mm[Hg]'
          )
        );
      }
      if (dia > 0) {
        observations.push(
          makeBase(
            '8462-4',
            'Diastolic blood pressure',
            dia,
            'mm[Hg]',
            'mm[Hg]'
          )
        );
      }
    }

    if (medicalRecord.temperature) {
      observations.push(
        makeBase(
          '8310-5',
          'Body temperature',
          Number(medicalRecord.temperature),
          'Cel',
          'Cel'
        )
      );
    }

    if (medicalRecord.weight) {
      observations.push(
        makeBase(
          '29463-7',
          'Body weight',
          Number(medicalRecord.weight),
          'kg',
          'kg'
        )
      );
    }

    if (medicalRecord.height) {
      observations.push(
        makeBase(
          '8302-2',
          'Body height',
          Number(medicalRecord.height),
          'cm',
          'cm'
        )
      );
    }

    if (medicalRecord.heartRate) {
      observations.push(
        makeBase(
          '8867-4',
          'Heart rate',
          Number(medicalRecord.heartRate),
          'beats/minute',
          '/min'
        )
      );
    }

    if (medicalRecord.respiratoryRate) {
      observations.push(
        makeBase(
          '9279-1',
          'Respiratory rate',
          Number(medicalRecord.respiratoryRate),
          'breaths/minute',
          '/min'
        )
      );
    }

    if (medicalRecord.spo2) {
      observations.push(
        makeBase(
          '59408-5',
          'Oxygen saturation in Arterial blood by Pulse oximetry',
          Number(medicalRecord.spo2),
          '%',
          '%'
        )
      );
    }

    return observations;
  }

  buildConditionResource(medicalRecord, appointment) {
    return {
      resourceType: 'Condition',
      clinicalStatus: {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/condition-clinical',
            code: 'active',
            display: 'Active',
          },
        ],
      },
      category: [
        {
          coding: [
            {
              system:
                'http://terminology.hl7.org/CodeSystem/condition-category',
              code: 'encounter-diagnosis',
              display: 'Encounter Diagnosis',
            },
          ],
        },
      ],
      code: {
        coding: [
          {
            system: 'http://hl7.org/fhir/sid/icd-10',
            code: medicalRecord.icd10Code,
            display: medicalRecord.icd10Display || medicalRecord.diagnosis,
          },
        ],
      },
      subject: {
        reference: `Patient/${appointment.patient.satusehatPatientId}`,
        display: appointment.patient.user.name,
      },
      encounter: {
        reference: `Encounter/${appointment.satusehatEncounterId}`,
      },
      recordedDate: new Date(medicalRecord.createdAt).toISOString(),
    };
  }

  buildMedicationRequestResources(prescription) {
    const appt = prescription.medicalRecord.appointment;
    const orgId = 'org-sim-klinik-pratama-001';
    return prescription.items.map((item) => ({
      resourceType: 'MedicationRequest',
      identifier: [
        {
          system: `http://sys-ids.kemkes.go.id/prescription/${orgId}`,
          value: prescription.id,
        },
        {
          system: `http://sys-ids.kemkes.go.id/prescription-item/${orgId}`,
          value: item.id,
        },
      ],
      status: 'active',
      intent: 'order',
      medicationCodeableConcept: {
        coding: [
          {
            system: 'http://sys-ids.kemkes.go.id/kfa',
            code: item.medicine.kfaCode,
            display: item.medicine.kfaDisplay || item.medicine.name,
          },
        ],
      },
      subject: {
        reference: `Patient/${appt.patient.satusehatPatientId}`,
        display: appt.patient.user.name,
      },
      encounter: {
        reference: `Encounter/${appt.satusehatEncounterId}`,
      },
      authoredOn: new Date(prescription.createdAt).toISOString(),
      requester: {
        reference: `Practitioner/${appt.doctor.satusehatPractitionerId}`,
        display: appt.doctor.user.name,
      },
      dosageInstruction: [
        {
          text: item.dosage,
          additionalInstruction: item.notes ? [{ text: item.notes }] : undefined,
        },
      ],
      dispenseRequest: {
        quantity: {
          value: item.quantity,
          unit: item.medicine.unit,
        },
      },
    }));
  }

  buildMedicationDispenseResources(prescription) {
    const appt = prescription.medicalRecord.appointment;
    return prescription.items
      .filter((it) => it.quantityDispensed > 0)
      .map((item) => ({
        resourceType: 'MedicationDispense',
        status: 'completed',
        medicationCodeableConcept: {
          coding: [
            {
              system: 'http://sys-ids.kemkes.go.id/kfa',
              code: item.medicine.kfaCode,
              display: item.medicine.kfaDisplay || item.medicine.name,
            },
          ],
        },
        subject: {
          reference: `Patient/${appt.patient.satusehatPatientId}`,
          display: appt.patient.user.name,
        },
        context: {
          reference: `Encounter/${appt.satusehatEncounterId}`,
        },
        quantity: {
          value: item.quantityDispensed,
          unit: item.medicine.unit,
        },
        whenHandedOver: new Date().toISOString(),
        dosageInstruction: [{ text: item.dosage }],
      }));
  }

  async syncEncounter(appointmentId) {
    const config = await this.getOrInitConfig();
    if (!config.isEnabled) return null;

    let appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true, poli: true } },
        poli: true,
      },
    });

    if (!appointment) throw ApiError.notFound('Appointment not found');

    if (!appointment.patient.satusehatPatientId && appointment.patient.nik) {
      await this.lookupPatientByNik(appointment.patient.nik, appointment.patient.id);
      appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: {
          patient: { include: { user: true } },
          doctor: { include: { user: true, poli: true } },
          poli: true,
        },
      });
    }

    if (!appointment.doctor.satusehatPractitionerId && appointment.doctor.nik) {
      await this.lookupPractitionerByNik(appointment.doctor.nik, appointment.doctor.id);
      appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: {
          patient: { include: { user: true } },
          doctor: { include: { user: true, poli: true } },
          poli: true,
        },
      });
    }

    if (!appointment.patient.satusehatPatientId) {
      const msg =
        'Pasien belum memiliki NIK / IHS ID SATUSEHAT. Lengkapi NIK pasien lalu coba sinkron ulang.';
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Encounter',
        action: 'CREATE_ENCOUNTER',
        entityType: 'Appointment',
        entityId: appointment.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { appointmentId: appointment.id },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    if (!appointment.doctor.satusehatPractitionerId) {
      const msg =
        'Dokter belum memiliki NIK / Practitioner IHS SATUSEHAT. Lengkapi profil dokter lalu coba sinkron ulang.';
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Encounter',
        action: 'CREATE_ENCOUNTER',
        entityType: 'Appointment',
        entityId: appointment.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { appointmentId: appointment.id },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    const payload = this.buildEncounterResource(appointment, config);

    try {
      const result = await this.sendFhirResource(config, 'Encounter', payload);
      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { satusehatEncounterId: result.externalId },
      });
      const log = await this.recordLog({
        mode: config.mode,
        resourceType: 'Encounter',
        action: 'CREATE_ENCOUNTER',
        entityType: 'Appointment',
        entityId: appointment.id,
        externalId: result.externalId,
        status: 'SUCCESS',
        httpStatus: result.httpStatus,
        requestPayload: payload,
        responsePayload: result.data,
      });
      return { ok: true, externalId: result.externalId, log };
    } catch (err) {
      logger.error('SATUSEHAT syncEncounter failed:', err);
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Encounter',
        action: 'CREATE_ENCOUNTER',
        entityType: 'Appointment',
        entityId: appointment.id,
        status: 'FAILED',
        httpStatus: err.httpStatus || 500,
        requestPayload: payload,
        responsePayload: err.responsePayload || null,
        errorMessage: err.message,
      });
      return { ok: false, error: err.message };
    }
  }

  async syncClinicalRecord(medicalRecordId) {
    const config = await this.getOrInitConfig();
    if (!config.isEnabled) return null;

    let record = await prisma.medicalRecord.findUnique({
      where: { id: medicalRecordId },
      include: {
        appointment: {
          include: {
            patient: { include: { user: true } },
            doctor: { include: { user: true, poli: true } },
            poli: true,
          },
        },
      },
    });

    if (!record) throw ApiError.notFound('Medical record not found');

    if (!record.appointment.satusehatEncounterId) {
      const encResult = await this.syncEncounter(record.appointmentId);
      if (!encResult?.ok) {
        return encResult;
      }
      record = await prisma.medicalRecord.findUnique({
        where: { id: medicalRecordId },
        include: {
          appointment: {
            include: {
              patient: { include: { user: true } },
              doctor: { include: { user: true, poli: true } },
              poli: true,
            },
          },
        },
      });
    }

    if (!record.icd10Code) {
      const msg =
        'Diagnosis rekam medis belum memiliki kode ICD-10 standar untuk dikirim ke SATUSEHAT.';
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Condition',
        action: 'CREATE_CONDITION',
        entityType: 'MedicalRecord',
        entityId: record.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { medicalRecordId: record.id },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    // 1. Sync Observation Vitals
    const obsPayloads = this.buildObservationResources(record, record.appointment);
    const observationIds = [];

    for (const obsPayload of obsPayloads) {
      try {
        const obsRes = await this.sendFhirResource(config, 'Observation', obsPayload);
        observationIds.push(obsRes.externalId);
        await this.recordLog({
          mode: config.mode,
          resourceType: 'Observation',
          action: 'CREATE_OBSERVATION',
          entityType: 'MedicalRecord',
          entityId: record.id,
          externalId: obsRes.externalId,
          status: 'SUCCESS',
          httpStatus: obsRes.httpStatus,
          requestPayload: obsPayload,
          responsePayload: obsRes.data,
        });
      } catch (err) {
        await this.recordLog({
          mode: config.mode,
          resourceType: 'Observation',
          action: 'CREATE_OBSERVATION',
          entityType: 'MedicalRecord',
          entityId: record.id,
          status: 'FAILED',
          httpStatus: err.httpStatus || 500,
          requestPayload: obsPayload,
          errorMessage: err.message,
        });
      }
    }

    // 2. Sync Condition (ICD-10)
    const condPayload = this.buildConditionResource(record, record.appointment);
    try {
      const condRes = await this.sendFhirResource(config, 'Condition', condPayload);
      await prisma.medicalRecord.update({
        where: { id: record.id },
        data: {
          satusehatConditionId: condRes.externalId,
          satusehatObservationIds: observationIds,
        },
      });
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Condition',
        action: 'CREATE_CONDITION',
        entityType: 'MedicalRecord',
        entityId: record.id,
        externalId: condRes.externalId,
        status: 'SUCCESS',
        httpStatus: condRes.httpStatus,
        requestPayload: condPayload,
        responsePayload: condRes.data,
      });

      return {
        ok: true,
        satusehatConditionId: condRes.externalId,
        observationCount: observationIds.length,
      };
    } catch (err) {
      await this.recordLog({
        mode: config.mode,
        resourceType: 'Condition',
        action: 'CREATE_CONDITION',
        entityType: 'MedicalRecord',
        entityId: record.id,
        status: 'FAILED',
        httpStatus: err.httpStatus || 500,
        requestPayload: condPayload,
        responsePayload: err.responsePayload || null,
        errorMessage: err.message,
      });
      return { ok: false, error: err.message };
    }
  }

  async syncPrescription(prescriptionId, stage = 'REQUEST') {
    const config = await this.getOrInitConfig();
    if (!config.isEnabled) return null;

    let prescription = await prisma.prescription.findUnique({
      where: { id: prescriptionId },
      include: {
        items: { include: { medicine: true } },
        medicalRecord: {
          include: {
            appointment: {
              include: {
                patient: { include: { user: true } },
                doctor: { include: { user: true, poli: true } },
                poli: true,
              },
            },
          },
        },
      },
    });

    if (!prescription) throw ApiError.notFound('Prescription not found');

    if (!prescription.medicalRecord.appointment.satusehatEncounterId) {
      const enc = await this.syncEncounter(prescription.medicalRecord.appointmentId);
      if (!enc?.ok) return enc;
      prescription = await prisma.prescription.findUnique({
        where: { id: prescriptionId },
        include: {
          items: { include: { medicine: true } },
          medicalRecord: {
            include: {
              appointment: {
                include: {
                  patient: { include: { user: true } },
                  doctor: { include: { user: true, poli: true } },
                  poli: true,
                },
              },
            },
          },
        },
      });
    }

    const missingKfa = prescription.items.filter((i) => !i.medicine.kfaCode);
    const resourceType =
      stage === 'DISPENSE' ? 'MedicationDispense' : 'MedicationRequest';

    if (missingKfa.length > 0) {
      const names = missingKfa.map((i) => i.medicine.name).join(', ');
      const msg = `Obat berikut belum dipetakan ke kode KFA Kemenkes: ${names}.`;
      await this.recordLog({
        mode: config.mode,
        resourceType,
        action: stage === 'DISPENSE' ? 'CREATE_DISPENSE' : 'CREATE_MEDICATION_REQUEST',
        entityType: 'Prescription',
        entityId: prescription.id,
        status: 'FAILED',
        httpStatus: 422,
        requestPayload: { prescriptionId: prescription.id, missingKfa: names },
        errorMessage: msg,
      });
      return { ok: false, error: msg };
    }

    const payloads =
      stage === 'DISPENSE'
        ? this.buildMedicationDispenseResources(prescription)
        : this.buildMedicationRequestResources(prescription);

    const createdIds = [];
    for (const payload of payloads) {
      try {
        const res = await this.sendFhirResource(config, resourceType, payload);
        createdIds.push(res.externalId);
        await this.recordLog({
          mode: config.mode,
          resourceType,
          action:
            stage === 'DISPENSE' ? 'CREATE_DISPENSE' : 'CREATE_MEDICATION_REQUEST',
          entityType: 'Prescription',
          entityId: prescription.id,
          externalId: res.externalId,
          status: 'SUCCESS',
          httpStatus: res.httpStatus,
          requestPayload: payload,
          responsePayload: res.data,
        });
      } catch (err) {
        await this.recordLog({
          mode: config.mode,
          resourceType,
          action:
            stage === 'DISPENSE' ? 'CREATE_DISPENSE' : 'CREATE_MEDICATION_REQUEST',
          entityType: 'Prescription',
          entityId: prescription.id,
          status: 'FAILED',
          httpStatus: err.httpStatus || 500,
          requestPayload: payload,
          errorMessage: err.message,
        });
      }
    }

    if (createdIds.length > 0) {
      await prisma.prescription.update({
        where: { id: prescription.id },
        data:
          stage === 'DISPENSE'
            ? { satusehatMedicationDispenseIds: createdIds }
            : { satusehatMedicationRequestIds: createdIds },
      });
    }

    return { ok: createdIds.length > 0, externalIds: createdIds };
  }
}

export const satusehatService = new SatusehatService();
