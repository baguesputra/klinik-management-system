export type Role =
  | 'SUPER_ADMIN'
  | 'ADMIN_KLINIK'
  | 'PERAWAT'
  | 'DOKTER'
  | 'APOTEKER'
  | 'KASIR'
  | 'PASIEN';

export type Gender = 'LAKI_LAKI' | 'PEREMPUAN';

export type BloodType = 'A' | 'B' | 'AB' | 'O';

export type AppointmentStatus =
  | 'MENUNGGU'
  | 'DIPANGGIL'
  | 'SELESAI'
  | 'DIBATALKAN';

export type PrescriptionStatus =
  | 'MENUNGGU'
  | 'DIPROSES'
  | 'SELESAI'
  | 'DIAMBIL_SEBAGIAN'
  | 'TIDAK_DIAMBIL';

export type PaymentMethod =
  | 'TUNAI'
  | 'BRI'
  | 'BNI'
  | 'BCA'
  | 'MANDIRI'
  | 'BSI'
  | 'QRIS'
  | 'OVO'
  | 'GOPAY'
  | 'DANA'
  | 'SHOPEEPAY'
  | 'BPJS'
  | 'ASURANSI_SWASTA';

export type PaymentStatus = 'BELUM_BAYAR' | 'SEBAGIAN' | 'LUNAS';

export type VoidStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type StockMutationType = 'MASUK' | 'KELUAR' | 'ADJUSTMENT';

export type IntegrationProvider = 'SATUSEHAT' | 'BPJS_PCARE';
export type IntegrationMode = 'MOCK' | 'SANDBOX' | 'PRODUCTION';
export type SyncStatus = 'PENDING' | 'SUCCESS' | 'FAILED';
export type AppointmentSource = 'WALK_IN' | 'WEB' | 'MOBILE_JKN';

export type DayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type DoctorSchedule = Partial<Record<DayOfWeek, [string, string]>>;

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiSuccessResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiPaginatedResponse<T> {
  success: boolean;
  message: string;
  data: T[];
  pagination: PaginationMeta;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  avatarUrl?: string | null;
  isVerified?: boolean;
  createdAt?: string;
}

export interface UserItem {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  isActive: boolean;
  isVerified: boolean;
  avatarUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  doctor?: {
    specialization: string;
    licenseNumber: string;
    schedule: DoctorSchedule;
  } | null;
  patient?: {
    medicalRecordNo: string;
    dateOfBirth: string;
    gender: Gender;
    bloodType?: string | null;
  } | null;
}

export interface Poli {
  id: string;
  code: string;
  name: string;
  bpjsPoliCode?: string | null;
  satusehatLocationId?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    doctors: number;
    appointments: number;
  };
}

export interface Doctor {
  id: string;
  specialization: string;
  licenseNumber: string;
  schedule: DoctorSchedule;
  consultFee: string | number;
  nik?: string | null;
  poliId?: string | null;
  satusehatPractitionerId?: string | null;
  bpjsDoctorCode?: string | null;
  poli?: {
    id: string;
    code: string;
    name: string;
    bpjsPoliCode?: string | null;
    satusehatLocationId?: string | null;
  } | null;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    avatarUrl?: string | null;
    isActive: boolean;
  };
  appointments?: Array<{
    id: string;
    date: string;
    queueNumber: number;
    status: AppointmentStatus;
    complaint?: string | null;
    patient: {
      id: string;
      user: { name: string };
    };
  }>;
}

export interface Patient {
  id: string;
  medicalRecordNo: string;
  dateOfBirth: string;
  gender: Gender;
  address?: string | null;
  bloodType?: string | null;
  allergies?: string | null;
  emergencyContact?: string | null;
  nik?: string | null;
  bpjsNo?: string | null;
  bpjsClass?: string | null;
  bpjsStatus?: string | null;
  bpjsProviderName?: string | null;
  satusehatPatientId?: string | null;
  temporaryPassword?: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    avatarUrl?: string | null;
    isActive: boolean;
    createdAt: string;
  };
  appointments?: Array<{
    id: string;
    date: string;
    queueNumber: number;
    status: AppointmentStatus;
    complaint?: string | null;
    doctor: {
      specialization: string;
      user: { name: string };
    };
  }>;
}

export interface Triage {
  id: string;
  bloodPressure?: string | null;
  heartRate?: number | null;
  respiratoryRate?: number | null;
  temperature?: number | null;
  spo2?: number | null;
  weight?: number | null;
  height?: number | null;
  chiefComplaint?: string | null;
  allergyNotes?: string | null;
  triageNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  nurse?: {
    id: string;
    name: string;
  } | null;
}

export interface ClinicalTemplateItem {
  medicineId: string;
  quantity: number;
  dosage: string;
  notes?: string | null;
}

export interface ClinicalTemplate {
  id: string;
  doctorId?: string | null;
  name: string;
  category?: string | null;
  icd10Code?: string | null;
  icd10Display?: string | null;
  diagnosis: string;
  subjective?: string | null;
  objective?: string | null;
  plan?: string | null;
  notes?: string | null;
  dischargeStatus?: string | null;
  items: ClinicalTemplateItem[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  doctor?: {
    id: string;
    user: { name: string };
  } | null;
}

export interface MedicalRecord {
  id: string;
  diagnosis: string;
  subjective?: string | null;
  objective?: string | null;
  plan?: string | null;
  icd10Code?: string | null;
  icd10Display?: string | null;
  dischargeStatus?: string | null;
  referralFacility?: string | null;
  referralPoli?: string | null;
  referralReason?: string | null;
  satusehatConditionId?: string | null;
  satusehatObservationIds?: string[] | null;
  notes?: string | null;
  bloodPressure?: string | null;
  heartRate?: number | null;
  respiratoryRate?: number | null;
  spo2?: number | null;
  weight?: number | null;
  height?: number | null;
  temperature?: number | null;
  createdAt: string;
  appointment: {
    id?: string;
    date: string;
    complaint?: string | null;
    isBpjs?: boolean;
    pcareVisitNo?: string | null;
    satusehatEncounterId?: string | null;
    doctor?: {
      specialization: string;
      user: { name: string };
    };
  };
  prescription?: {
    id: string;
    status: PrescriptionStatus;
    notes?: string | null;
    satusehatMedicationRequestIds?: string[] | null;
    satusehatMedicationDispenseIds?: string[] | null;
    items: Array<{
      quantity: number;
      dosage: string;
      notes?: string | null;
      medicine: {
        name: string;
        genericName?: string | null;
        unit: string;
        kfaCode?: string | null;
      };
    }>;
  } | null;
}

export interface Appointment {
  id: string;
  poliId?: string | null;
  date: string;
  queueNumber: number;
  complaint?: string | null;
  status: AppointmentStatus;
  notes?: string | null;
  source?: AppointmentSource;
  bookingCode?: string | null;
  isBpjs?: boolean;
  bpjsNo?: string | null;
  pcareRegistrationNo?: string | null;
  pcareVisitNo?: string | null;
  satusehatEncounterId?: string | null;
  calledAt?: string | null;
  callCount?: number;
  callTarget?: 'TRIAGE' | 'POLI' | null;
  createdAt: string;
  poli?: {
    id: string;
    code: string;
    name: string;
    bpjsPoliCode?: string | null;
    satusehatLocationId?: string | null;
  } | null;
  patient: {
    id: string;
    medicalRecordNo: string;
    dateOfBirth?: string;
    gender?: Gender;
    bloodType?: string | null;
    allergies?: string | null;
    nik?: string | null;
    bpjsNo?: string | null;
    bpjsStatus?: string | null;
    satusehatPatientId?: string | null;
    user: { name: string; phone?: string | null };
  };
  doctor: {
    id: string;
    specialization: string;
    consultFee?: string | number;
    poliId?: string | null;
    bpjsDoctorCode?: string | null;
    satusehatPractitionerId?: string | null;
    user: { name: string };
  };
  triage?: Triage | null;
  medicalRecord?: {
    id: string;
    diagnosis: string;
    subjective?: string | null;
    objective?: string | null;
    plan?: string | null;
    icd10Code?: string | null;
    icd10Display?: string | null;
    dischargeStatus?: string | null;
    satusehatConditionId?: string | null;
    bloodPressure?: string | null;
    heartRate?: number | null;
    respiratoryRate?: number | null;
    spo2?: number | null;
    weight?: number | null;
    height?: number | null;
    temperature?: number | null;
    createdAt?: string;
    prescription?: {
      id: string;
      status: PrescriptionStatus;
      items: Array<{
        quantityDispensed: number;
        medicine: { price: string | number };
      }>;
    } | null;
  } | null;
  billing?: {
    id: string;
    invoiceNumber: string;
    totalAmount: string | number;
    paidAmount?: string | number;
    paymentStatus: PaymentStatus;
  } | null;
}

export interface StockMutation {
  id: string;
  type: StockMutationType;
  quantity: number;
  reason?: string | null;
  createdAt: string;
}

export interface Medicine {
  id: string;
  name: string;
  genericName?: string | null;
  category: string;
  unit: string;
  price: string | number;
  stock: number;
  minStock: number;
  description?: string | null;
  expiryDate?: string | null;
  kfaCode?: string | null;
  kfaDisplay?: string | null;
  bpjsMedicineCode?: string | null;
  isActive: boolean;
  isLowStock: boolean;
  isExpired: boolean;
  createdAt: string;
  updatedAt: string;
  stockMutations?: StockMutation[];
}

export interface PrescriptionItem {
  id: string;
  quantity: number;
  quantityDispensed: number;
  dosage: string;
  notes?: string | null;
  medicine: {
    id: string;
    name: string;
    genericName?: string | null;
    unit: string;
    price: string | number;
    stock: number;
    kfaCode?: string | null;
    kfaDisplay?: string | null;
  };
}

export interface Prescription {
  id: string;
  status: PrescriptionStatus;
  notes?: string | null;
  satusehatMedicationRequestIds?: string[] | null;
  satusehatMedicationDispenseIds?: string[] | null;
  createdAt: string;
  updatedAt: string;
  medicalRecord: {
    id: string;
    diagnosis: string;
    createdAt: string;
    appointment: {
      id: string;
      date: string;
      patient: {
        id: string;
        medicalRecordNo: string;
        user: { name: string; phone?: string | null };
      };
      doctor: {
        id: string;
        specialization: string;
        user: { name: string };
      };
    };
  };
  items: PrescriptionItem[];
}

export interface Payment {
  id: string;
  amount: string | number;
  amountPaid: string | number;
  change: string | number;
  method: PaymentMethod;
  referenceNo?: string | null;
  notes?: string | null;
  isVoid: boolean;
  createdBy: string;
  createdAt: string;
  kasir: { name: string };
  voidRequest?: {
    id: string;
    status: VoidStatus;
    reason: string;
    reviewNotes?: string | null;
  } | null;
}

export interface Billing {
  id: string;
  invoiceNumber: string;
  consultFee: string | number;
  medicineFee: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  paymentMethod?: PaymentMethod | null;
  paymentStatus: PaymentStatus;
  isBpjs: boolean;
  bpjsNo?: string | null;
  bpjsCoveredAmount?: string | number | null;
  insuranceProvider?: string | null;
  insuranceClaimNo?: string | null;
  insuranceCovered?: string | number | null;
  notes?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
  appointment: {
    id: string;
    date: string;
    complaint?: string | null;
    patient: {
      id: string;
      medicalRecordNo: string;
      user: { name: string; phone?: string | null };
    };
    doctor: {
      specialization: string;
      consultFee: string | number;
      user: { name: string };
    };
  };
  payments: Payment[];
}

export interface VoidRequestItem {
  id: string;
  paymentId: string;
  reason: string;
  status: VoidStatus;
  requestedBy: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  requester: { id: string; name: string; email: string };
  reviewer?: { id: string; name: string } | null;
  payment: {
    id: string;
    billingId: string;
    amount: string | number;
    method: PaymentMethod;
    referenceNo?: string | null;
    createdAt: string;
    billing: {
      id: string;
      invoiceNumber: string;
      appointment: {
        patient: {
          medicalRecordNo: string;
          user: { name: string };
        };
      };
    };
  };
}

export interface DailyReport {
  date: string;
  totalTransactions: number;
  totalIncome: number;
  consultFeeTotal: number;
  medicineFeeTotal: number;
  byPaymentMethod: Record<string, number>;
  byStatus: {
    BELUM_BAYAR: number;
    SEBAGIAN: number;
    LUNAS: number;
  };
}

export interface MonthlyReport {
  month: string;
  totalTransactions: number;
  totalIncome: number;
  consultFeeTotal: number;
  medicineFeeTotal: number;
  byPaymentMethod: Record<string, number>;
  byStatus: {
    BELUM_BAYAR: number;
    SEBAGIAN: number;
    LUNAS: number;
  };
  byDay: Record<string, number>;
}

export interface HealthStatus {
  status: string;
  app: string;
  version: string;
  environment: string;
  uptime: string;
  timestamp: string;
  responseTime: string;
  services: {
    database: string;
    redis: string;
  };
}

export interface IntegrationConfig {
  id: string;
  provider: IntegrationProvider;
  mode: IntegrationMode;
  isEnabled: boolean;
  autoSync: boolean;
  baseUrl?: string | null;
  organizationId?: string | null;
  clientId?: string | null;
  hasClientSecret: boolean;
  clientSecretMasked?: string | null;
  userKey?: string | null;
  username?: string | null;
  hasPassword: boolean;
  passwordMasked?: string | null;
  kdAplikasi?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationSyncLog {
  id: string;
  provider: IntegrationProvider;
  mode: IntegrationMode;
  resourceType: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  externalId?: string | null;
  status: SyncStatus;
  httpStatus?: number | null;
  requestPayload?: unknown;
  responsePayload?: unknown;
  errorMessage?: string | null;
  createdAt: string;
}

export interface IntegrationSummary {
  configs: IntegrationConfig[];
  syncStats: {
    totalLogs: number;
    successLogs: number;
    failedLogs: number;
    todaySuccessLogs: number;
    todayFailedLogs: number;
  };
  readiness: {
    patientsTotal: number;
    patientsWithNik: number;
    patientsWithIhs: number;
    patientsWithBpjs: number;
    doctorsTotal: number;
    doctorsWithNik: number;
    doctorsWithIhs: number;
    doctorsWithPoli: number;
    medicinesTotal: number;
    medicinesWithKfa: number;
    polisCount: number;
    appointmentsTotal: number;
    appointmentsBpjs: number;
    appointmentsSyncedEncounter: number;
    appointmentsSyncedPcare: number;
  };
  recentFailedLogs: IntegrationSyncLog[];
}

export interface Icd10Item {
  code: string;
  display: string;
  indonesian?: string;
}

export interface KfaItem {
  code: string;
  display: string;
  genericName?: string;
  unit?: string;
}

export interface BpjsPesertaInfo {
  noKartu: string;
  nik: string;
  nama: string;
  tglLahir?: string;
  aktif: boolean;
  ketAktif: string;
  jnsKelas?: { kode: string; nama: string };
  jnsPeserta?: { kode: string; nama: string };
  kdProviderPst?: { kdProvider: string; nmProvider: string };
  mode?: IntegrationMode;
}

export interface PcareReferences {
  dischargeStatuses: Array<{ code: string; label: string }>;
  referralFacilities: Array<{ code: string; name: string }>;
  referralPolis: Array<{ code: string; name: string }>;
}

export interface AntreanStatusInfo {
  date: string;
  totalAntrean: number;
  sisaAntrean: number;
  antreanDipanggil: number;
  kuotaJkn: number;
}

export interface QueueDisplayItem {
  id: string;
  queueNumber: number;
  displayCode: string;
  maskedName: string;
  status: AppointmentStatus;
  isBpjs: boolean;
  hasTriage: boolean;
  poliId?: string | null;
  poliCode: string;
  poliName: string;
  doctorName: string;
  specialization: string;
  callTarget: 'TRIAGE' | 'POLI';
  targetLabel: string;
  calledAt?: string | null;
  callCount: number;
  updatedAt: string;
}

export interface QueueDisplayPoliSummary {
  id: string;
  code: string;
  name: string;
  prefix: string;
  currentCall: QueueDisplayItem | null;
  nextWaiting: QueueDisplayItem | null;
  waitingCount: number;
  calledCount: number;
  completedCount: number;
  totalCount: number;
}

export interface QueueDisplayPharmacyItem {
  id: string;
  displayCode: string;
  maskedName: string;
  poliName: string;
  status: PrescriptionStatus;
  updatedAt: string;
}

export interface QueueDisplayCallEvent {
  id: string;
  queueNumber: number;
  displayCode: string;
  maskedName: string;
  target: 'TRIAGE' | 'POLI';
  targetLabel: string;
  poliCode?: string | null;
  poliName: string;
  doctorName: string;
  calledAt: string;
  callCount: number;
  isRecall: boolean;
}

export interface QueueDisplayPharmacyEvent {
  id: string;
  displayCode: string;
  maskedName: string;
  status: PrescriptionStatus;
  updatedAt: string;
}

export interface QueueDisplaySnapshot {
  clinicName: string;
  date: string;
  generatedAt: string;
  selectedPoliCode: string;
  availablePolis: Array<{ id: string; code: string; name: string }>;
  stats: {
    totalToday: number;
    waitingTotal: number;
    calledTotal: number;
    completedTotal: number;
  };
  currentSpotlight: QueueDisplayItem | null;
  activeCalls: QueueDisplayItem[];
  upcomingQueue: QueueDisplayItem[];
  polis: QueueDisplayPoliSummary[];
  pharmacy: {
    waitingCount: number;
    processing: QueueDisplayPharmacyItem[];
    readyForPickup: QueueDisplayPharmacyItem[];
  };
  runningText: string[];
}

export interface QueueDisplayStreamUpdate {
  snapshot: QueueDisplaySnapshot;
  trigger: {
    type: string;
    appointmentId?: string;
    prescriptionId?: string;
    callEvent?: QueueDisplayCallEvent;
    pharmacyEvent?: QueueDisplayPharmacyEvent;
    timestamp: string;
  };
}
