// src/modules/appointments/appointments.validator.js
import { z } from 'zod';
import { validate } from '../auth/auth.validator.js';

const AppointmentStatusEnum = z.enum([
  'MENUNGGU',
  'DIPANGGIL',
  'SELESAI',
  'DIBATALKAN',
]);

const AppointmentSourceEnum = z.enum([
  'WALK_IN',
  'WEB',
  'MOBILE_JKN',
]);

const blankToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

const blankToUndefined = (val) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const isTodayOrFutureDate = (val) => {
  const d = new Date(val);
  if (isNaN(d.getTime())) return false;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return d.getTime() >= startOfToday.getTime() - 7 * 60 * 60 * 1000;
};

export const createAppointmentSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
  doctorId: z.string().uuid('Invalid doctor ID'),
  poliId: z.preprocess(blankToNull, z.string().uuid('Poli ID tidak valid').optional().nullable()),
  date: z.string().refine(isTodayOrFutureDate, {
    message: 'Tanggal kunjungan minimal hari ini',
  }),
  complaint: z.string().min(3, 'Complaint is required').max(500),
  source: AppointmentSourceEnum.optional(),
  isBpjs: z.boolean().optional(),
  bpjsNo: z.preprocess(
    blankToNull,
    z.string().regex(/^\d{13}$/, 'Nomor kartu BPJS harus tepat 13 digit angka').optional().nullable()
  ),
  overrideSchedule: z.boolean().optional(),
});

export const createMyAppointmentSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
  poliId: z.preprocess(blankToNull, z.string().uuid('Poli ID tidak valid').optional().nullable()),
  date: z.string().refine(isTodayOrFutureDate, {
    message: 'Tanggal kunjungan minimal hari ini',
  }),
  complaint: z.string().min(3, 'Complaint is required').max(500),
  isBpjs: z.boolean().optional(),
  bpjsNo: z.preprocess(
    blankToNull,
    z.string().regex(/^\d{13}$/, 'Nomor kartu BPJS harus tepat 13 digit angka').optional().nullable()
  ),
});

export const quickCheckInSchema = z
  .object({
    patientId: z.string().uuid('ID pasien tidak valid').optional(),
    newPatient: z
      .object({
        name: z.string().min(2, 'Nama pasien minimal 2 karakter'),
        email: z.preprocess(blankToUndefined, z.string().email('Format email tidak valid').optional()),
        phone: z.preprocess(blankToUndefined, z.string().optional()),
        dateOfBirth: z.string().refine((val) => !isNaN(Date.parse(val)), {
          message: 'Tanggal lahir tidak valid',
        }),
        gender: z.enum(['LAKI_LAKI', 'PEREMPUAN']),
        address: z.preprocess(blankToUndefined, z.string().optional()),
        bloodType: z.enum(['A', 'B', 'AB', 'O']).optional(),
        allergies: z.preprocess(blankToUndefined, z.string().optional()),
        emergencyContact: z.preprocess(blankToUndefined, z.string().optional()),
        nik: z.preprocess(
          blankToNull,
          z.string().regex(/^\d{16}$/, 'NIK harus tepat 16 digit angka').optional().nullable()
        ),
        bpjsNo: z.preprocess(
          blankToNull,
          z.string().regex(/^\d{13}$/, 'Nomor kartu BPJS harus tepat 13 digit angka').optional().nullable()
        ),
      })
      .optional(),
    doctorId: z.string().uuid('Pilih dokter tujuan'),
    poliId: z.preprocess(blankToNull, z.string().uuid().optional().nullable()),
    date: z.string().refine((val) => !isNaN(Date.parse(val)), { message: 'Format tanggal tidak valid' }).optional(),
    complaint: z.string().min(3, 'Keluhan minimal 3 karakter').max(500),
    isBpjs: z.boolean().optional(),
    bpjsNo: z.preprocess(
      blankToNull,
      z.string().regex(/^\d{13}$/, 'Nomor kartu BPJS harus tepat 13 digit angka').optional().nullable()
    ),
    overrideSchedule: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.patientId || data.newPatient), {
    message: 'Pilih pasien terdaftar atau isi data pasien baru',
  });

export const triageSchema = z.object({
  bloodPressure: z.preprocess(blankToNull, z.string().max(30).optional().nullable()),
  heartRate: z.number().int().positive().max(250).optional().nullable(),
  respiratoryRate: z.number().int().positive().max(100).optional().nullable(),
  temperature: z.number().positive().max(45).optional().nullable(),
  spo2: z.number().int().min(50).max(100).optional().nullable(),
  weight: z.number().positive().max(400).optional().nullable(),
  height: z.number().positive().max(260).optional().nullable(),
  chiefComplaint: z.preprocess(blankToNull, z.string().max(500).optional().nullable()),
  allergyNotes: z.preprocess(blankToNull, z.string().max(500).optional().nullable()),
  triageNotes: z.preprocess(blankToNull, z.string().max(1000).optional().nullable()),
  updatePatientAllergies: z.boolean().optional(),
});

export const updateStatusSchema = z.object({
  status: AppointmentStatusEnum.refine(
    (val) => val !== 'MENUNGGU',
    { message: 'Cannot set status back to MENUNGGU' }
  ),
  notes: z.string().max(500).optional(),
  callTarget: z.enum(['TRIAGE', 'POLI']).optional(),
});

export const recallAppointmentSchema = z.object({
  callTarget: z.enum(['TRIAGE', 'POLI']).optional(),
});

export const queryAppointmentSchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  date: z.string().optional(),
  status: AppointmentStatusEnum.optional(),
  doctorId: z.string().uuid().optional(),
  patientId: z.string().uuid().optional(),
  poliId: z.string().uuid().optional(),
  isBpjs: z.enum(['true', 'false']).optional(),
});

export { validate };