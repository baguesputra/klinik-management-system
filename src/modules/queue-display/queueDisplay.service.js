// src/modules/queue-display/queueDisplay.service.js
import { prisma } from '../../config/database.js';

const DEFAULT_CLINIC_NAME = 'Klinik Pratama Sehat Sentosa';

const DEFAULT_RUNNING_TEXT = [
  'Selamat datang — Harap menunggu panggilan nomor antrean Anda pada layar atau pengeras suara.',
  'Peserta BPJS Kesehatan / Mobile JKN dimohon menyiapkan KTP & Kartu JKN aktif.',
  'Pasien yang belum melakukan pemeriksaan Tanda Vital (TTV) silakan menuju Ruang Triage Perawat saat dipanggil.',
  'Pengambilan obat dilakukan di Loket Farmasi setelah nama & nomor antrean tampil di panel Siap Diambil.',
];

export function maskPatientName(fullName) {
  if (!fullName || typeof fullName !== 'string') return 'Pasien';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Pasien';
  if (parts.length === 1) return parts[0];
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase();
  return lastInitial ? `${parts[0]} ${lastInitial}.` : parts[0];
}

export function derivePoliPrefix(poli) {
  const rawCode = poli?.code?.trim() || '';
  if (rawCode.toUpperCase().startsWith('POLI-')) {
    const suffix = rawCode.slice(5).replace(/[^A-Za-z0-9]/g, '');
    if (suffix[0]) return suffix[0].toUpperCase();
  }
  const cleanCode = rawCode.replace(/[^A-Za-z0-9]/g, '');
  if (cleanCode[0]) return cleanCode[0].toUpperCase();

  const cleanName = (poli?.name || '').replace(/[^A-Za-z0-9]/g, '');
  if (cleanName[0]) return cleanName[0].toUpperCase();

  return 'Q';
}

export function formatDisplayCode(queueNumber, poli) {
  const num = Number(queueNumber) || 0;
  return `${derivePoliPrefix(poli)}-${String(num).padStart(2, '0')}`;
}

export function resolveTargetLabel(callTarget, poli) {
  if (callTarget === 'TRIAGE') return 'Ruang Triage Perawat';
  return poli?.name || 'Ruang Pemeriksaan';
}

export function buildCallEventPayload(appointment, isRecall = false) {
  const calledAt =
    appointment.calledAt instanceof Date
      ? appointment.calledAt.toISOString()
      : appointment.calledAt || new Date().toISOString();

  return {
    id: appointment.id,
    queueNumber: appointment.queueNumber,
    displayCode: formatDisplayCode(appointment.queueNumber, appointment.poli),
    maskedName: maskPatientName(appointment.patient?.user?.name),
    target: appointment.callTarget || 'POLI',
    targetLabel: resolveTargetLabel(appointment.callTarget, appointment.poli),
    poliCode: appointment.poli?.code || null,
    poliName: appointment.poli?.name || 'Poli Umum',
    doctorName: appointment.doctor?.user?.name || '-',
    calledAt,
    callCount: appointment.callCount || 1,
    isRecall,
  };
}

export function buildPharmacyEventPayload(prescription) {
  const apt = prescription.medicalRecord?.appointment;
  const updatedAt =
    prescription.updatedAt instanceof Date
      ? prescription.updatedAt.toISOString()
      : prescription.updatedAt || new Date().toISOString();

  return {
    id: prescription.id,
    displayCode: apt ? formatDisplayCode(apt.queueNumber, apt.poli) : 'RX',
    maskedName: maskPatientName(apt?.patient?.user?.name),
    status: prescription.status,
    updatedAt,
  };
}

function getWibTodayDateString() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export class QueueDisplayService {
  async getSnapshot({ date, poliCode } = {}) {
    const targetDate =
      typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? date
        : getWibTodayDateString();

    const dateStart = new Date(`${targetDate}T00:00:00.000Z`);
    const dateEnd = new Date(`${targetDate}T23:59:59.999Z`);
    const normalizedPoliCode =
      typeof poliCode === 'string' &&
      poliCode.trim() !== '' &&
      poliCode.trim().toUpperCase() !== 'ALL'
        ? poliCode.trim().toUpperCase()
        : null;

    const [bpjsConfig, activePolis, rawAppointments, rawPrescriptions] =
      await Promise.all([
        prisma.integrationConfig.findUnique({
          where: { provider: 'BPJS_PCARE' },
          select: { metadata: true },
        }),
        prisma.poli.findMany({
          where: { isActive: true },
          orderBy: { code: 'asc' },
          select: { id: true, code: true, name: true },
        }),
        prisma.appointment.findMany({
          where: {
            date: { gte: dateStart, lte: dateEnd },
            status: { not: 'DIBATALKAN' },
          },
          orderBy: [{ queueNumber: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            queueNumber: true,
            status: true,
            isBpjs: true,
            calledAt: true,
            callCount: true,
            callTarget: true,
            updatedAt: true,
            date: true,
            poli: {
              select: { id: true, code: true, name: true },
            },
            doctor: {
              select: {
                id: true,
                specialization: true,
                user: { select: { name: true } },
              },
            },
            patient: {
              select: {
                user: { select: { name: true } },
              },
            },
            triage: {
              select: { id: true },
            },
          },
        }),
        prisma.prescription.findMany({
          where: {
            status: { in: ['MENUNGGU', 'DIPROSES', 'SELESAI', 'DIAMBIL_SEBAGIAN'] },
            OR: [
              { createdAt: { gte: dateStart, lte: dateEnd } },
              {
                medicalRecord: {
                  appointment: {
                    date: { gte: dateStart, lte: dateEnd },
                  },
                },
              },
            ],
          },
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            medicalRecord: {
              select: {
                appointment: {
                  select: {
                    id: true,
                    queueNumber: true,
                    poli: { select: { code: true, name: true } },
                    patient: {
                      select: {
                        user: { select: { name: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
      ]);

    const clinicName =
      (bpjsConfig?.metadata &&
      typeof bpjsConfig.metadata === 'object' &&
      'faskesName' in bpjsConfig.metadata &&
      typeof bpjsConfig.metadata.faskesName === 'string' &&
      bpjsConfig.metadata.faskesName.trim()) ||
      DEFAULT_CLINIC_NAME;

    const allMapped = rawAppointments.map((apt) => {
      const target = apt.callTarget || (apt.triage ? 'POLI' : 'POLI');
      return {
        id: apt.id,
        queueNumber: apt.queueNumber,
        displayCode: formatDisplayCode(apt.queueNumber, apt.poli),
        maskedName: maskPatientName(apt.patient?.user?.name),
        status: apt.status,
        isBpjs: Boolean(apt.isBpjs),
        hasTriage: Boolean(apt.triage),
        poliId: apt.poli?.id || null,
        poliCode: apt.poli?.code || 'UMUM',
        poliName: apt.poli?.name || 'Poli Umum',
        doctorName: apt.doctor?.user?.name || '-',
        specialization: apt.doctor?.specialization || 'Dokter',
        callTarget: target,
        targetLabel: resolveTargetLabel(target, apt.poli),
        calledAt: apt.calledAt ? apt.calledAt.toISOString() : null,
        callCount: apt.callCount || 0,
        updatedAt: apt.updatedAt.toISOString(),
      };
    });

    const filteredAppointments = normalizedPoliCode
      ? allMapped.filter(
          (item) => item.poliCode.toUpperCase() === normalizedPoliCode
        )
      : allMapped;

    const activeCalls = filteredAppointments
      .filter((item) => item.status === 'DIPANGGIL')
      .sort((a, b) => {
        const timeA = new Date(a.calledAt || a.updatedAt).getTime();
        const timeB = new Date(b.calledAt || b.updatedAt).getTime();
        return timeB - timeA;
      });

    const currentSpotlight = activeCalls[0] ?? null;

    const upcomingQueue = filteredAppointments
      .filter((item) => item.status === 'MENUNGGU')
      .slice(0, 12);

    const visiblePolis = normalizedPoliCode
      ? activePolis.filter((p) => p.code.toUpperCase() === normalizedPoliCode)
      : activePolis;

    const polis = visiblePolis.map((poli) => {
      const poliItems = allMapped.filter((item) => item.poliId === poli.id);
      const poliCalled = poliItems
        .filter((item) => item.status === 'DIPANGGIL')
        .sort((a, b) => {
          const timeA = new Date(a.calledAt || a.updatedAt).getTime();
          const timeB = new Date(b.calledAt || b.updatedAt).getTime();
          return timeB - timeA;
        });
      const poliWaiting = poliItems.filter((item) => item.status === 'MENUNGGU');
      const poliCompleted = poliItems.filter((item) => item.status === 'SELESAI');

      return {
        id: poli.id,
        code: poli.code,
        name: poli.name,
        prefix: derivePoliPrefix(poli),
        currentCall: poliCalled[0] ?? null,
        nextWaiting: poliWaiting[0] ?? null,
        waitingCount: poliWaiting.length,
        calledCount: poliCalled.length,
        completedCount: poliCompleted.length,
        totalCount: poliItems.length,
      };
    });

    const waitingRxCount = rawPrescriptions.filter(
      (rx) => rx.status === 'MENUNGGU'
    ).length;

    const mapRx = (rx) => {
      const apt = rx.medicalRecord?.appointment;
      return {
        id: rx.id,
        displayCode: apt ? formatDisplayCode(apt.queueNumber, apt.poli) : 'RX',
        maskedName: maskPatientName(apt?.patient?.user?.name),
        poliName: apt?.poli?.name || 'Farmasi',
        status: rx.status,
        updatedAt: rx.updatedAt.toISOString(),
      };
    };

    const processingRx = rawPrescriptions
      .filter((rx) => rx.status === 'DIPROSES')
      .slice(0, 8)
      .map(mapRx);

    const readyRx = rawPrescriptions
      .filter((rx) => rx.status === 'SELESAI' || rx.status === 'DIAMBIL_SEBAGIAN')
      .slice(0, 8)
      .map(mapRx);

    return {
      clinicName,
      date: targetDate,
      generatedAt: new Date().toISOString(),
      selectedPoliCode: normalizedPoliCode || 'ALL',
      availablePolis: activePolis,
      stats: {
        totalToday: filteredAppointments.length,
        waitingTotal: filteredAppointments.filter((i) => i.status === 'MENUNGGU').length,
        calledTotal: activeCalls.length,
        completedTotal: filteredAppointments.filter((i) => i.status === 'SELESAI').length,
      },
      currentSpotlight,
      activeCalls: activeCalls.slice(0, 6),
      upcomingQueue,
      polis,
      pharmacy: {
        waitingCount: waitingRxCount,
        processing: processingRx,
        readyForPickup: readyRx,
      },
      runningText: DEFAULT_RUNNING_TEXT,
    };
  }
}

export const queueDisplayService = new QueueDisplayService();
