// src/modules/clinical-templates/clinicalTemplates.validator.js
import { z } from 'zod';
import { validate } from '../auth/auth.validator.js';

const blankToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

const optionalCleanString = (max = 500) =>
  z.preprocess(blankToNull, z.string().max(max).optional().nullable());

const templateItemSchema = z.object({
  medicineId: z.string().uuid('ID obat tidak valid'),
  quantity: z.number().int().min(1, 'Jumlah obat minimal 1'),
  dosage: z.string().min(2, 'Aturan pakai wajib diisi').max(200),
  notes: optionalCleanString(200),
});

export const createClinicalTemplateSchema = z.object({
  name: z.string().min(2, 'Nama template minimal 2 karakter').max(120),
  category: optionalCleanString(60),
  icd10Code: optionalCleanString(20),
  icd10Display: optionalCleanString(250),
  diagnosis: z.string().min(3, 'Diagnosis utama wajib diisi').max(250),
  subjective: optionalCleanString(1000),
  objective: optionalCleanString(1000),
  plan: optionalCleanString(1000),
  notes: optionalCleanString(1000),
  dischargeStatus: optionalCleanString(20),
  items: z.array(templateItemSchema).default([]),
  isGlobal: z.boolean().optional(),
});

export const updateClinicalTemplateSchema = z
  .object({
    name: z.string().min(2).max(120).optional(),
    category: optionalCleanString(60),
    icd10Code: optionalCleanString(20),
    icd10Display: optionalCleanString(250),
    diagnosis: z.string().min(3).max(250).optional(),
    subjective: optionalCleanString(1000),
    objective: optionalCleanString(1000),
    plan: optionalCleanString(1000),
    notes: optionalCleanString(1000),
    dischargeStatus: optionalCleanString(20),
    items: z.array(templateItemSchema).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diperbarui',
  });

export { validate };
