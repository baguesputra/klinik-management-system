import type {
  AppointmentStatus,
  DayOfWeek,
  Gender,
  PaymentMethod,
  PaymentStatus,
  PrescriptionStatus,
  Role,
  StockMutationType,
  VoidStatus,
} from '@/types/api';

export function formatRupiah(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

const JS_DAY_TO_KEY: Record<number, DayOfWeek> = {
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
};

export function getDayKeyFromDate(dateInput: Date | string): DayOfWeek {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return JS_DAY_TO_KEY[d.getDay()];
}

export function calculateAge(dateOfBirth: string | Date): number {
  const dob = new Date(dateOfBirth);
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export function calculateBmi(
  weightKg?: number | null,
  heightCm?: number | null
): { bmi: number; label: string; tone: 'emerald' | 'amber' | 'rose' | 'cyan' } | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  if (bmi < 18.5) return { bmi, label: 'Berat Badan Kurang', tone: 'amber' };
  if (bmi < 25) return { bmi, label: 'Normal (Ideal)', tone: 'emerald' };
  if (bmi < 30) return { bmi, label: 'Berat Badan Berlebih', tone: 'amber' };
  return { bmi, label: 'Obesitas', tone: 'rose' };
}

export const DAYS_ORDER: DayOfWeek[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DAY_LABELS_ID: Record<DayOfWeek, string> = {
  monday: 'Senin',
  tuesday: 'Selasa',
  wednesday: 'Rabu',
  thursday: 'Kamis',
  friday: 'Jumat',
  saturday: 'Sabtu',
  sunday: 'Minggu',
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN_KLINIK: 'Admin Klinik',
  PERAWAT: 'Perawat',
  DOKTER: 'Dokter',
  APOTEKER: 'Apoteker',
  KASIR: 'Kasir',
  PASIEN: 'Pasien',
};

export const GENDER_LABELS: Record<Gender, string> = {
  LAKI_LAKI: 'Laki-laki',
  PEREMPUAN: 'Perempuan',
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  MENUNGGU: 'Menunggu',
  DIPANGGIL: 'Dipanggil',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
};

export const PRESCRIPTION_STATUS_LABELS: Record<PrescriptionStatus, string> = {
  MENUNGGU: 'Menunggu',
  DIPROSES: 'Sedang Diproses',
  SELESAI: 'Selesai Diambil',
  DIAMBIL_SEBAGIAN: 'Diambil Sebagian',
  TIDAK_DIAMBIL: 'Tidak Diambil',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  BELUM_BAYAR: 'Belum Bayar',
  SEBAGIAN: 'Dibayar Sebagian',
  LUNAS: 'Lunas',
};

export const VOID_STATUS_LABELS: Record<VoidStatus, string> = {
  PENDING: 'Menunggu Persetujuan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
};

export const STOCK_MUTATION_LABELS: Record<StockMutationType, string> = {
  MASUK: 'Stok Masuk',
  KELUAR: 'Stok Keluar',
  ADJUSTMENT: 'Penyesuaian',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TUNAI: 'Tunai',
  BRI: 'Transfer BRI',
  BNI: 'Transfer BNI',
  BCA: 'Transfer BCA',
  MANDIRI: 'Transfer Mandiri',
  BSI: 'Transfer BSI',
  QRIS: 'QRIS',
  OVO: 'OVO',
  GOPAY: 'GoPay',
  DANA: 'DANA',
  SHOPEEPAY: 'ShopeePay',
  BPJS: 'BPJS Kesehatan',
  ASURANSI_SWASTA: 'Asuransi Swasta',
};

export const PAYMENT_METHOD_GROUPS: Array<{
  group: string;
  methods: Array<{ value: PaymentMethod; label: string; shortLabel: string }>;
}> = [
  {
    group: 'Tunai',
    methods: [{ value: 'TUNAI', label: 'Uang Tunai', shortLabel: 'Tunai' }],
  },
  {
    group: 'Transfer Bank',
    methods: [
      { value: 'BCA', label: 'Bank BCA', shortLabel: 'BCA' },
      { value: 'BRI', label: 'Bank BRI', shortLabel: 'BRI' },
      { value: 'BNI', label: 'Bank BNI', shortLabel: 'BNI' },
      { value: 'MANDIRI', label: 'Bank Mandiri', shortLabel: 'Mandiri' },
      { value: 'BSI', label: 'Bank Syariah Indonesia', shortLabel: 'BSI' },
    ],
  },
  {
    group: 'QRIS & Dompet Digital',
    methods: [
      { value: 'QRIS', label: 'QRIS', shortLabel: 'QRIS' },
      { value: 'GOPAY', label: 'GoPay', shortLabel: 'GoPay' },
      { value: 'OVO', label: 'OVO', shortLabel: 'OVO' },
      { value: 'DANA', label: 'DANA', shortLabel: 'DANA' },
      { value: 'SHOPEEPAY', label: 'ShopeePay', shortLabel: 'ShopeePay' },
    ],
  },
  {
    group: 'Penjaminan',
    methods: [
      { value: 'BPJS', label: 'BPJS Kesehatan', shortLabel: 'BPJS' },
      {
        value: 'ASURANSI_SWASTA',
        label: 'Asuransi Swasta',
        shortLabel: 'Asuransi',
      },
    ],
  },
];

export const NON_CASH_REQUIRES_REF: PaymentMethod[] = [
  'BRI',
  'BNI',
  'BCA',
  'MANDIRI',
  'BSI',
  'QRIS',
  'OVO',
  'GOPAY',
  'DANA',
  'SHOPEEPAY',
];
