// src/modules/doctors/doctors.validator.js
import { z } from 'zod';
import { validate } from '../auth/auth.validator.js';

const DayEnum = z.enum([
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'
]);

// Format jam: "08:00" sampai "23:59"
const TimeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time format, use HH:MM');

// Schedule: { monday: ["08:00", "16:00"], ... }
// Tiap hari harus punya tepat 2 elemen [jamBuka, jamTutup]
// jamBuka harus lebih awal dari jamTutup
const DaySchedule = z.tuple([TimeString, TimeString]).refine(
  ([open, close]) => open < close,
  { message: 'Opening time must be earlier than closing time' }
);

const ScheduleSchema = z.object({
  monday: DaySchedule,
  tuesday: DaySchedule,
  wednesday: DaySchedule,
  thursday: DaySchedule,
  friday: DaySchedule,
  saturday: DaySchedule,
  sunday: DaySchedule,
}).partial().refine(
  (schedule) => Object.keys(schedule).length > 0,
  { message: 'Schedule must have at least one day' }
);

const blankToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

export const createDoctorSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  specialization: z.string().min(3, 'Specialization is required'),
  licenseNumber: z.string().min(3, 'License number is required'),
  schedule: ScheduleSchema,
  consultFee: z.number().min(0, 'Consult fee cannot be negative').optional(),
  nik: z.preprocess(
    blankToNull,
    z.string().regex(/^\d{16}$/, 'NIK dokter harus tepat 16 digit angka').optional().nullable()
  ),
  poliId: z.preprocess(blankToNull, z.string().uuid('Poli ID tidak valid').optional().nullable()),
  bpjsDoctorCode: z.preprocess(blankToNull, z.string().max(40).optional().nullable()),
});

export const updateDoctorSchema = z.object({
  specialization: z.string().min(3).optional(),
  licenseNumber: z.string().min(3).optional(),
  schedule: ScheduleSchema.optional(),
  consultFee: z.number().min(0, 'Consult fee cannot be negative').optional(),
  nik: z.preprocess(
    blankToNull,
    z.string().regex(/^\d{16}$/, 'NIK dokter harus tepat 16 digit angka').optional().nullable()
  ),
  poliId: z.preprocess(blankToNull, z.string().uuid('Poli ID tidak valid').optional().nullable()),
  bpjsDoctorCode: z.preprocess(blankToNull, z.string().max(40).optional().nullable()),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' }
);

export const queryDoctorSchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  search: z.string().optional(),
  specialization: z.string().optional(),
});

export { validate };