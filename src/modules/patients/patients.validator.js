// src/modules/patients/patients.validator.js
import { z } from 'zod';
import { validate } from '../auth/auth.validator.js';

const GenderEnum = z.enum(['LAKI_LAKI', 'PEREMPUAN']);
const BloodTypeEnum = z.enum(['A', 'B', 'AB', 'O']);

const blankToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

const optionalNikSchema = z.preprocess(
  blankToNull,
  z.string().regex(/^\d{16}$/, 'NIK harus tepat 16 digit angka').optional().nullable()
);

const optionalBpjsNoSchema = z.preprocess(
  blankToNull,
  z.string().regex(/^\d{13}$/, 'Nomor kartu BPJS harus tepat 13 digit angka').optional().nullable()
);

const optionalCleanString = (max = 200) =>
  z.preprocess(blankToNull, z.string().max(max).optional().nullable());

export const createPatientSchema = z.object({
  // User info
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().email('Invalid email format').optional()
  ),
  password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/).optional(),
  phone: z.string().optional(),

  // Patient info
  dateOfBirth: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid date format',
  }),
  gender: GenderEnum,
  address: z.string().optional(),
  bloodType: BloodTypeEnum.optional(),
  allergies: z.string().optional(),
  emergencyContact: z.string().optional(),
  nik: optionalNikSchema,
  bpjsNo: optionalBpjsNoSchema,
  bpjsClass: optionalCleanString(40),
  bpjsStatus: optionalCleanString(40),
  bpjsProviderName: optionalCleanString(120),
});

export const createMyPatientProfileSchema = z.object({
  dateOfBirth: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid date format',
  }),
  gender: GenderEnum,
  address: z.string().optional(),
  bloodType: BloodTypeEnum.optional(),
  allergies: z.string().optional(),
  emergencyContact: z.string().optional(),
  nik: optionalNikSchema,
  bpjsNo: optionalBpjsNoSchema,
});

export const updatePatientSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  bloodType: BloodTypeEnum.optional(),
  allergies: z.string().optional(),
  emergencyContact: z.string().optional(),
  nik: optionalNikSchema,
  bpjsNo: optionalBpjsNoSchema,
  bpjsClass: optionalCleanString(40),
  bpjsStatus: optionalCleanString(40),
  bpjsProviderName: optionalCleanString(120),
});

export const createMedicalRecordSchema = z.object({
  appointmentId: z.string().uuid('Invalid appointment ID'),
  diagnosis: z.string().min(3, 'Diagnosis is required'),
  subjective: optionalCleanString(1000),
  objective: optionalCleanString(1000),
  plan: optionalCleanString(1000),
  icd10Code: optionalCleanString(20),
  icd10Display: optionalCleanString(250),
  dischargeStatus: optionalCleanString(20),
  referralFacility: optionalCleanString(120),
  referralPoli: optionalCleanString(120),
  referralReason: optionalCleanString(500),
  notes: z.string().optional(),
  bloodPressure: optionalCleanString(30),
  heartRate: z.number().int().positive().max(250).optional().nullable(),
  respiratoryRate: z.number().int().positive().max(100).optional().nullable(),
  spo2: z.number().int().min(50).max(100).optional().nullable(),
  weight: z.number().positive().optional().nullable(),
  height: z.number().positive().optional().nullable(),
  temperature: z.number().positive().optional().nullable(),
});

export const queryPatientSchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  search: z.string().optional(),
  gender: GenderEnum.optional(),
  bloodType: BloodTypeEnum.optional(),
});

export { validate };