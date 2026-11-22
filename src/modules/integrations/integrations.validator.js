// src/modules/integrations/integrations.validator.js
import { z } from 'zod';
import { validate } from '../auth/auth.validator.js';

export const validateParams = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: 'Validasi parameter gagal',
      errors: result.error.flatten().fieldErrors,
    });
  }
  req.params = result.data;
  next();
};

export const providerParamSchema = z.object({
  provider: z.enum(['SATUSEHAT', 'BPJS_PCARE']),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('ID tidak valid'),
});

export const updateConfigSchema = z
  .object({
    mode: z.enum(['MOCK', 'SANDBOX', 'PRODUCTION']).optional(),
    isEnabled: z.boolean().optional(),
    autoSync: z.boolean().optional(),
    baseUrl: z.string().max(300).optional().nullable(),
    organizationId: z.string().max(120).optional().nullable(),
    clientId: z.string().max(200).optional().nullable(),
    clientSecret: z.string().max(200).optional().nullable(),
    userKey: z.string().max(200).optional().nullable(),
    username: z.string().max(120).optional().nullable(),
    password: z.string().max(200).optional().nullable(),
    kdAplikasi: z.string().max(20).optional().nullable(),
    metadata: z.record(z.unknown()).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diisi',
  });

export const createPoliSchema = z.object({
  code: z.string().min(2, 'Kode poli minimal 2 karakter').max(30),
  name: z.string().min(3, 'Nama poli minimal 3 karakter').max(120),
  bpjsPoliCode: z.string().max(20).optional().nullable(),
  satusehatLocationId: z.string().max(120).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updatePoliSchema = z
  .object({
    code: z.string().min(2).max(30).optional(),
    name: z.string().min(3).max(120).optional(),
    bpjsPoliCode: z.string().max(20).optional().nullable(),
    satusehatLocationId: z.string().max(120).optional().nullable(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diisi',
  });

export const lookupPatientNikSchema = z.object({
  nik: z.string().regex(/^\d{16}$/, 'NIK harus tepat 16 digit angka'),
  patientId: z.string().uuid().optional().nullable(),
});

export const lookupPractitionerNikSchema = z.object({
  nik: z.string().regex(/^\d{16}$/, 'NIK harus tepat 16 digit angka'),
  doctorId: z.string().uuid().optional().nullable(),
});

export const checkPesertaSchema = z
  .object({
    nik: z.string().optional().nullable(),
    bpjsNo: z.string().optional().nullable(),
    patientId: z.string().uuid().optional().nullable(),
  })
  .refine(
    (data) => Boolean((data.nik && data.nik.trim()) || (data.bpjsNo && data.bpjsNo.trim())),
    { message: 'Isi NIK 16 digit atau Nomor Kartu BPJS 13 digit.' }
  );

export const antreanAmbilSchema = z
  .object({
    nik: z.string().optional().nullable(),
    bpjsNo: z.string().optional().nullable(),
    patientId: z.string().uuid().optional().nullable(),
    poliId: z.string().uuid().optional().nullable(),
    bpjsPoliCode: z.string().max(20).optional().nullable(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
      .optional(),
    complaint: z.string().min(3, 'Keluhan minimal 3 karakter').max(500).optional(),
  })
  .refine(
    (data) =>
      Boolean(
        (data.nik && data.nik.trim()) ||
          (data.bpjsNo && data.bpjsNo.trim()) ||
          data.patientId
      ),
    { message: 'Identitas peserta (NIK, No. BPJS, atau Patient ID) wajib diisi.' }
  );

export const antreanBatalSchema = z.object({
  bookingCode: z.string().min(3, 'Kode booking wajib diisi'),
  reason: z.string().max(250).optional(),
});

export const syncPrescriptionStageSchema = z.object({
  stage: z.enum(['REQUEST', 'DISPENSE']).optional(),
});

export { validate };
