// src/modules/appointments/appointments.service.js
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';

const appointmentSelect = {
  id: true,
  poliId: true,
  date: true,
  queueNumber: true,
  complaint: true,
  status: true,
  notes: true,
  source: true,
  bookingCode: true,
  isBpjs: true,
  bpjsNo: true,
  pcareRegistrationNo: true,
  pcareVisitNo: true,
  satusehatEncounterId: true,
  calledAt: true,
  callCount: true,
  callTarget: true,
  createdAt: true,
  poli: {
    select: {
      id: true,
      code: true,
      name: true,
      bpjsPoliCode: true,
      satusehatLocationId: true,
    },
  },
  patient: {
    select: {
      id: true,
      medicalRecordNo: true,
      dateOfBirth: true,
      gender: true,
      bloodType: true,
      allergies: true,
      nik: true,
      bpjsNo: true,
      bpjsStatus: true,
      satusehatPatientId: true,
      user: { select: { name: true, phone: true } },
    },
  },
  doctor: {
    select: {
      id: true,
      specialization: true,
      consultFee: true,
      poliId: true,
      bpjsDoctorCode: true,
      satusehatPractitionerId: true,
      user: { select: { name: true } },
    },
  },
  triage: {
    select: {
      id: true,
      bloodPressure: true,
      heartRate: true,
      respiratoryRate: true,
      temperature: true,
      spo2: true,
      weight: true,
      height: true,
      chiefComplaint: true,
      allergyNotes: true,
      triageNotes: true,
      createdAt: true,
      updatedAt: true,
      nurse: {
        select: { id: true, name: true },
      },
    },
  },
  medicalRecord: {
    select: {
      id: true,
      diagnosis: true,
      subjective: true,
      objective: true,
      plan: true,
      icd10Code: true,
      icd10Display: true,
      dischargeStatus: true,
      satusehatConditionId: true,
      bloodPressure: true,
      heartRate: true,
      respiratoryRate: true,
      spo2: true,
      weight: true,
      height: true,
      temperature: true,
      createdAt: true,
      prescription: {
        select: {
          id: true,
          status: true,
          items: {
            select: {
              quantityDispensed: true,
              medicine: { select: { price: true } },
            },
          },
        },
      },
    },
  },
  billing: {
    select: {
      id: true,
      invoiceNumber: true,
      totalAmount: true,
      paidAmount: true,
      paymentStatus: true,
    },
  },
};

// Helper — map angka hari JS ke key schedule dokter
const DAY_MAP = {
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
};

export class AppointmentsService {
  // ── Get All ───────────────────────────────────────────
  async getAll(query) {
    const { page, limit, skip } = getPagination(query);
    const { date, status, doctorId, patientId, poliId, isBpjs } = query;

    const where = {
      ...(status && { status }),
      ...(doctorId && { doctorId }),
      ...(patientId && { patientId }),
      ...(poliId && { poliId }),
      ...(isBpjs === 'true' && { isBpjs: true }),
      ...(isBpjs === 'false' && { isBpjs: false }),
      ...(date && {
        date: {
          gte: new Date(`${date}T00:00:00.000Z`),
          lte: new Date(`${date}T23:59:59.999Z`),
        },
      }),
    };

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        select: appointmentSelect,
        skip,
        take: limit,
        orderBy: [{ date: 'asc' }, { queueNumber: 'asc' }],
      }),
      prisma.appointment.count({ where }),
    ]);

    return { appointments, pagination: buildPaginationMeta(total, page, limit) };
  }

  // ── Get My Appointments (PASIEN) ──────────────────────
  async getMyAppointments(userId, query) {
    // Cari patient dari userId
    const patient = await prisma.patient.findUnique({ where: { userId } });
    if (!patient) throw ApiError.notFound('Patient profile not found');

    return this.getAll({ ...query, patientId: patient.id });
  }

  // ── Get By ID ─────────────────────────────────────────
  async getById(id, requesterId, requesterRole) {
    const appointment = await prisma.appointment.findUnique({
      where: { id },
      select: appointmentSelect,
    });

    if (!appointment) throw ApiError.notFound('Appointment not found');

    if (requesterRole === 'PASIEN') {
      const patient = await prisma.patient.findUnique({
        where: { userId: requesterId },
      });
      if (!patient || patient.id !== appointment.patient.id) {
        throw ApiError.forbidden('Access denied');
      }
    }

    return appointment;
  }

  // ── Create My Appointment (PASIEN) ────────────────────
  async createMyAppointment(userId, data) {
    const patient = await prisma.patient.findUnique({ where: { userId } });
    if (!patient) throw ApiError.notFound('Patient profile not found');

    return this.create({
      ...data,
      patientId: patient.id,
      source: data.source || 'WEB',
    });
  }

  // ── Create ────────────────────────────────────────────
  async create(data) {
    const {
      patientId,
      doctorId,
      date,
      complaint,
      poliId,
      source,
      isBpjs,
      bpjsNo,
      overrideSchedule,
    } = data;

    const appointmentDate = new Date(date);
    const dayKey = DAY_MAP[appointmentDate.getDay()];

    // Validasi patient ada
    const patient = await prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw ApiError.notFound('Patient not found');

    // Validasi doctor ada
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor) throw ApiError.notFound('Doctor not found');

    // Validasi dokter praktek di hari tersebut kecuali override walk-in loket
    const schedule = doctor.schedule;
    if (!overrideSchedule && !schedule[dayKey]) {
      throw ApiError.badRequest(
        `Doctor does not practice on ${dayKey}`
      );
    }

    const resolvedPoliId = poliId || doctor.poliId || null;
    if (poliId) {
      const poli = await prisma.poli.findUnique({ where: { id: poliId } });
      if (!poli) throw ApiError.notFound('Poli not found');
    }

    const resolvedIsBpjs = Boolean(isBpjs);
    const resolvedBpjsNo = bpjsNo || (resolvedIsBpjs ? patient.bpjsNo || null : null);

    // Validasi pasien tidak punya appointment aktif di hari & dokter yang sama
    const dateStr = appointmentDate.toISOString().split('T')[0];
    const dateStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dateEnd = new Date(`${dateStr}T23:59:59.999Z`);

    const conflict = await prisma.appointment.findFirst({
      where: {
        patientId,
        doctorId,
        status: { in: ['MENUNGGU', 'DIPANGGIL'] },
        date: { gte: dateStart, lte: dateEnd },
      },
    });

    if (conflict) {
      throw ApiError.conflict(
        'Patient already has an active appointment with this doctor on this date'
      );
    }

    // Auto queue number — pakai transaksi untuk hindari race condition
    return prisma.$transaction(async (tx) => {
      // Lock — cari nomor antrian tertinggi hari ini untuk dokter ini
      const lastQueue = await tx.appointment.findFirst({
        where: {
          doctorId,
          date: { gte: dateStart, lte: dateEnd },
        },
        orderBy: { queueNumber: 'desc' },
        select: { queueNumber: true },
      });

      const queueNumber = (lastQueue?.queueNumber ?? 0) + 1;

      return tx.appointment.create({
        data: {
          patientId,
          doctorId,
          poliId: resolvedPoliId,
          date: appointmentDate,
          queueNumber,
          complaint,
          status: 'MENUNGGU',
          source: source || 'WALK_IN',
          isBpjs: resolvedIsBpjs,
          bpjsNo: resolvedBpjsNo,
        },
        select: appointmentSelect,
      });
    });
  }

  // ── Quick Check-In (1-Step Walk-In Pasien Baru / Lama) ─
  async quickCheckIn(data) {
    const {
      patientId,
      newPatient,
      doctorId,
      poliId,
      date,
      complaint,
      isBpjs,
      bpjsNo,
      overrideSchedule,
    } = data;

    const appointmentDate = date ? new Date(date) : new Date();
    const dayKey = DAY_MAP[appointmentDate.getDay()];

    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor) throw ApiError.notFound('Dokter tidak ditemukan');

    const schedule = doctor.schedule || {};
    if (!overrideSchedule && !schedule[dayKey]) {
      throw ApiError.badRequest(
        `Dokter tidak memiliki jadwal praktek pada hari ${dayKey}. Centang opsi "Izinkan Walk-In di Luar Jadwal" bila tetap ingin mendaftarkan.`
      );
    }

    const resolvedPoliId = poliId || doctor.poliId || null;
    if (poliId) {
      const poli = await prisma.poli.findUnique({ where: { id: poliId } });
      if (!poli) throw ApiError.notFound('Poli tidak ditemukan');
    }

    const dateStr = appointmentDate.toISOString().split('T')[0];
    const dateStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dateEnd = new Date(`${dateStr}T23:59:59.999Z`);

    if (newPatient) {
      if (newPatient.email) {
        const emailExists = await prisma.user.findUnique({
          where: { email: newPatient.email.trim().toLowerCase() },
        });
        if (emailExists) throw ApiError.conflict('Email pasien sudah terdaftar');
      }
      if (newPatient.nik) {
        const nikExists = await prisma.patient.findUnique({
          where: { nik: newPatient.nik },
        });
        if (nikExists) throw ApiError.conflict('NIK pasien sudah terdaftar');
      }
    }

    return prisma.$transaction(async (tx) => {
      let targetPatient = null;
      let isNewPatient = false;
      let temporaryPassword = null;

      if (patientId) {
        targetPatient = await tx.patient.findUnique({ where: { id: patientId } });
        if (!targetPatient) throw ApiError.notFound('Data pasien tidak ditemukan');
      } else {
        isNewPatient = true;
        temporaryPassword = `Pasien${Math.random().toString(36).slice(-6).toUpperCase()}`;
        const hashedPassword = await bcrypt.hash(temporaryPassword, 12);
        const resolvedEmail =
          newPatient.email?.trim().toLowerCase() ||
          `pasien-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@pasien.klinik.local`;

        const createdUser = await tx.user.create({
          data: {
            name: newPatient.name.trim(),
            email: resolvedEmail,
            password: hashedPassword,
            phone: newPatient.phone?.trim() || null,
            role: 'PASIEN',
            isVerified: true,
          },
        });

        targetPatient = await tx.patient.create({
          data: {
            userId: createdUser.id,
            dateOfBirth: new Date(newPatient.dateOfBirth),
            gender: newPatient.gender,
            address: newPatient.address || null,
            bloodType: newPatient.bloodType || null,
            allergies: newPatient.allergies || null,
            emergencyContact: newPatient.emergencyContact || null,
            nik: newPatient.nik || null,
            bpjsNo: newPatient.bpjsNo || bpjsNo || null,
          },
        });
      }

      const conflict = await tx.appointment.findFirst({
        where: {
          patientId: targetPatient.id,
          doctorId,
          status: { in: ['MENUNGGU', 'DIPANGGIL'] },
          date: { gte: dateStart, lte: dateEnd },
        },
      });
      if (conflict) {
        throw ApiError.conflict(
          'Pasien ini sudah memiliki antrean aktif pada dokter yang sama hari ini'
        );
      }

      const lastQueue = await tx.appointment.findFirst({
        where: {
          doctorId,
          date: { gte: dateStart, lte: dateEnd },
        },
        orderBy: { queueNumber: 'desc' },
        select: { queueNumber: true },
      });
      const queueNumber = (lastQueue?.queueNumber ?? 0) + 1;

      const resolvedIsBpjs = Boolean(isBpjs);
      const resolvedBpjsNo =
        bpjsNo || (resolvedIsBpjs ? targetPatient.bpjsNo || null : null);

      const appointment = await tx.appointment.create({
        data: {
          patientId: targetPatient.id,
          doctorId,
          poliId: resolvedPoliId,
          date: appointmentDate,
          queueNumber,
          complaint: complaint.trim(),
          status: 'MENUNGGU',
          source: 'WALK_IN',
          isBpjs: resolvedIsBpjs,
          bpjsNo: resolvedBpjsNo,
        },
        select: appointmentSelect,
      });

      return {
        appointment,
        isNewPatient,
        temporaryPassword,
      };
    });
  }

  // ── Save Nurse Triage / Pengkajian Awal ───────────────
  async saveTriage(appointmentId, data, nurseUserId) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { patient: true },
    });
    if (!appointment) throw ApiError.notFound('Kunjungan tidak ditemukan');
    if (['DIBATALKAN', 'SELESAI'].includes(appointment.status)) {
      throw ApiError.badRequest(
        `Triage tidak dapat diperbarui karena status kunjungan ${appointment.status}`
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.triage.upsert({
        where: { appointmentId },
        create: {
          appointmentId,
          nurseId: nurseUserId,
          bloodPressure: data.bloodPressure ?? null,
          heartRate: data.heartRate ?? null,
          respiratoryRate: data.respiratoryRate ?? null,
          temperature: data.temperature ?? null,
          spo2: data.spo2 ?? null,
          weight: data.weight ?? null,
          height: data.height ?? null,
          chiefComplaint: data.chiefComplaint ?? null,
          allergyNotes: data.allergyNotes ?? null,
          triageNotes: data.triageNotes ?? null,
        },
        update: {
          nurseId: nurseUserId,
          ...(data.bloodPressure !== undefined && { bloodPressure: data.bloodPressure }),
          ...(data.heartRate !== undefined && { heartRate: data.heartRate }),
          ...(data.respiratoryRate !== undefined && { respiratoryRate: data.respiratoryRate }),
          ...(data.temperature !== undefined && { temperature: data.temperature }),
          ...(data.spo2 !== undefined && { spo2: data.spo2 }),
          ...(data.weight !== undefined && { weight: data.weight }),
          ...(data.height !== undefined && { height: data.height }),
          ...(data.chiefComplaint !== undefined && { chiefComplaint: data.chiefComplaint }),
          ...(data.allergyNotes !== undefined && { allergyNotes: data.allergyNotes }),
          ...(data.triageNotes !== undefined && { triageNotes: data.triageNotes }),
        },
      });

      if (data.updatePatientAllergies && data.allergyNotes !== undefined) {
        await tx.patient.update({
          where: { id: appointment.patientId },
          data: { allergies: data.allergyNotes },
        });
      }
    });

    return this.getById(appointmentId);
  }

  // ── Update Status ─────────────────────────────────────
  async updateStatus(id, data, requesterId, requesterRole) {
    const appointment = await this.getById(id);

    // Appointment yang sudah SELESAI atau DIBATALKAN tidak bisa diubah lagi
    if (['SELESAI', 'DIBATALKAN'].includes(appointment.status)) {
      throw ApiError.badRequest(
        `Cannot update appointment with status ${appointment.status}`
      );
    }

    // DOKTER hanya bisa update appointment miliknya
    if (requesterRole === 'DOKTER') {
      const doctor = await prisma.doctor.findUnique({
        where: { userId: requesterId },
      });
      if (!doctor || doctor.id !== appointment.doctor.id) {
        throw ApiError.forbidden('Cannot update other doctor\'s appointment');
      }
    }

    const resolvedCallTarget =
      data.callTarget || (requesterRole === 'PERAWAT' ? 'TRIAGE' : 'POLI');

    return prisma.appointment.update({
      where: { id },
      data: {
        status: data.status,
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.status === 'DIPANGGIL' && {
          calledAt: new Date(),
          callCount: { increment: 1 },
          callTarget: resolvedCallTarget,
        }),
      },
      select: appointmentSelect,
    });
  }

  // ── Recall (Panggil Ulang ke Layar TV) ────────────────
  async recall(id, data, requesterId, requesterRole) {
    const appointment = await this.getById(id);

    if (['SELESAI', 'DIBATALKAN'].includes(appointment.status)) {
      throw ApiError.badRequest(
        `Tidak dapat memanggil ulang kunjungan berstatus ${appointment.status}`
      );
    }

    if (requesterRole === 'DOKTER') {
      const doctor = await prisma.doctor.findUnique({
        where: { userId: requesterId },
      });
      if (!doctor || doctor.id !== appointment.doctor.id) {
        throw ApiError.forbidden("Cannot recall other doctor's appointment");
      }
    }

    const resolvedTarget =
      data?.callTarget ||
      appointment.callTarget ||
      (requesterRole === 'PERAWAT' ? 'TRIAGE' : 'POLI');

    return prisma.appointment.update({
      where: { id },
      data: {
        status: 'DIPANGGIL',
        calledAt: new Date(),
        callCount: { increment: 1 },
        callTarget: resolvedTarget,
      },
      select: appointmentSelect,
    });
  }

  // ── Cancel (soft delete) ──────────────────────────────
  async cancel(id, requesterId, requesterRole) {
    const appointment = await this.getById(id);

    // Hanya appointment dengan status MENUNGGU yang bisa dibatalkan
    if (appointment.status !== 'MENUNGGU') {
      throw ApiError.badRequest(
        `Cannot cancel appointment with status ${appointment.status}`
      );
    }

    // PASIEN hanya bisa batalkan miliknya sendiri
    if (requesterRole === 'PASIEN') {
      const patient = await prisma.patient.findUnique({
        where: { userId: requesterId },
      });
      if (!patient || patient.id !== appointment.patient.id) {
        throw ApiError.forbidden('Cannot cancel other patient\'s appointment');
      }
    }

    return prisma.appointment.update({
      where: { id },
      data: { status: 'DIBATALKAN' },
      select: appointmentSelect,
    });
  }
}

export const appointmentsService = new AppointmentsService();