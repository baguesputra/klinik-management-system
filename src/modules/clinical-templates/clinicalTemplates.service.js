// src/modules/clinical-templates/clinicalTemplates.service.js
import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';

export class ClinicalTemplatesService {
  async getDoctorByUserId(userId) {
    return prisma.doctor.findUnique({ where: { userId } });
  }

  async getAll(userId, userRole, query = {}) {
    const { category, search } = query;
    let doctorId = null;

    if (userRole === 'DOKTER') {
      const doctor = await this.getDoctorByUserId(userId);
      doctorId = doctor?.id ?? null;
    }

    const where = {
      isActive: true,
      ...(userRole === 'DOKTER'
        ? {
            OR: [
              { doctorId: null },
              ...(doctorId ? [{ doctorId }] : []),
            ],
          }
        : {}),
      ...(category && {
        category: { contains: category, mode: 'insensitive' },
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { diagnosis: { contains: search, mode: 'insensitive' } },
          { icd10Code: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const templates = await prisma.clinicalTemplate.findMany({
      where,
      include: {
        doctor: {
          select: {
            id: true,
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ name: 'asc' }],
    });

    // Urutkan template pribadi dokter dulu baru preset sistem
    return templates.sort((a, b) => {
      const aPersonal = a.doctorId ? 0 : 1;
      const bPersonal = b.doctorId ? 0 : 1;
      if (aPersonal !== bPersonal) return aPersonal - bPersonal;
      return a.name.localeCompare(b.name, 'id-ID');
    });
  }

  async create(userId, userRole, data) {
    let targetDoctorId = null;

    if (userRole === 'DOKTER') {
      const doctor = await this.getDoctorByUserId(userId);
      if (!doctor) {
        throw ApiError.notFound('Profil dokter tidak ditemukan untuk akun ini');
      }
      targetDoctorId = doctor.id;
    } else if (userRole === 'SUPER_ADMIN') {
      targetDoctorId = data.isGlobal ? null : null;
    }

    return prisma.clinicalTemplate.create({
      data: {
        doctorId: targetDoctorId,
        name: data.name.trim(),
        category: data.category || null,
        icd10Code: data.icd10Code || null,
        icd10Display: data.icd10Display || null,
        diagnosis: data.diagnosis.trim(),
        subjective: data.subjective || null,
        objective: data.objective || null,
        plan: data.plan || null,
        notes: data.notes || null,
        dischargeStatus: data.dischargeStatus || '3',
        items: data.items ?? [],
      },
      include: {
        doctor: {
          select: {
            id: true,
            user: { select: { name: true } },
          },
        },
      },
    });
  }

  async update(id, userId, userRole, data) {
    const existing = await prisma.clinicalTemplate.findUnique({ where: { id } });
    if (!existing) {
      throw ApiError.notFound('Template klinis tidak ditemukan');
    }

    if (userRole === 'DOKTER') {
      const doctor = await this.getDoctorByUserId(userId);
      if (!doctor || existing.doctorId !== doctor.id) {
        throw ApiError.forbidden('Anda hanya dapat mengubah template milik Anda sendiri');
      }
    }

    return prisma.clinicalTemplate.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.icd10Code !== undefined && { icd10Code: data.icd10Code }),
        ...(data.icd10Display !== undefined && { icd10Display: data.icd10Display }),
        ...(data.diagnosis !== undefined && { diagnosis: data.diagnosis.trim() }),
        ...(data.subjective !== undefined && { subjective: data.subjective }),
        ...(data.objective !== undefined && { objective: data.objective }),
        ...(data.plan !== undefined && { plan: data.plan }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.dischargeStatus !== undefined && { dischargeStatus: data.dischargeStatus }),
        ...(data.items !== undefined && { items: data.items }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
      include: {
        doctor: {
          select: {
            id: true,
            user: { select: { name: true } },
          },
        },
      },
    });
  }

  async remove(id, userId, userRole) {
    const existing = await prisma.clinicalTemplate.findUnique({ where: { id } });
    if (!existing) {
      throw ApiError.notFound('Template klinis tidak ditemukan');
    }

    if (userRole === 'DOKTER') {
      const doctor = await this.getDoctorByUserId(userId);
      if (!doctor || existing.doctorId !== doctor.id) {
        throw ApiError.forbidden('Anda hanya dapat menghapus template milik Anda sendiri');
      }
    }

    await prisma.clinicalTemplate.delete({ where: { id } });
    return { deleted: true, id };
  }
}

export const clinicalTemplatesService = new ClinicalTemplatesService();
