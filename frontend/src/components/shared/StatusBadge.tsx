import { Badge } from '@/components/ui/badge';
import {
  APPOINTMENT_STATUS_LABELS,
  GENDER_LABELS,
  PAYMENT_STATUS_LABELS,
  PRESCRIPTION_STATUS_LABELS,
  ROLE_LABELS,
  STOCK_MUTATION_LABELS,
  VOID_STATUS_LABELS,
} from '@/lib/format';
import type {
  AppointmentStatus,
  Gender,
  PaymentStatus,
  PrescriptionStatus,
  Role,
  StockMutationType,
  VoidStatus,
} from '@/types/api';

const ROLE_VARIANT: Record<
  Role,
  'purple' | 'indigo' | 'teal' | 'default' | 'success' | 'warning' | 'secondary'
> = {
  SUPER_ADMIN: 'purple',
  ADMIN_KLINIK: 'indigo',
  PERAWAT: 'teal',
  DOKTER: 'default',
  APOTEKER: 'success',
  KASIR: 'warning',
  PASIEN: 'secondary',
};

export function RoleBadge({ role }: { role: Role }) {
  return <Badge variant={ROLE_VARIANT[role]}>{ROLE_LABELS[role]}</Badge>;
}

const APPOINTMENT_VARIANT: Record<
  AppointmentStatus,
  'warning' | 'default' | 'success' | 'destructive'
> = {
  MENUNGGU: 'warning',
  DIPANGGIL: 'default',
  SELESAI: 'success',
  DIBATALKAN: 'destructive',
};

export function AppointmentStatusBadge({
  status,
}: {
  status: AppointmentStatus;
}) {
  return (
    <Badge variant={APPOINTMENT_VARIANT[status]}>
      {APPOINTMENT_STATUS_LABELS[status]}
    </Badge>
  );
}

const PRESCRIPTION_VARIANT: Record<
  PrescriptionStatus,
  'warning' | 'default' | 'success' | 'indigo' | 'destructive'
> = {
  MENUNGGU: 'warning',
  DIPROSES: 'default',
  SELESAI: 'success',
  DIAMBIL_SEBAGIAN: 'indigo',
  TIDAK_DIAMBIL: 'destructive',
};

export function PrescriptionStatusBadge({
  status,
}: {
  status: PrescriptionStatus;
}) {
  return (
    <Badge variant={PRESCRIPTION_VARIANT[status]}>
      {PRESCRIPTION_STATUS_LABELS[status]}
    </Badge>
  );
}

const PAYMENT_VARIANT: Record<
  PaymentStatus,
  'destructive' | 'warning' | 'success'
> = {
  BELUM_BAYAR: 'destructive',
  SEBAGIAN: 'warning',
  LUNAS: 'success',
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge variant={PAYMENT_VARIANT[status]}>
      {PAYMENT_STATUS_LABELS[status]}
    </Badge>
  );
}

const VOID_VARIANT: Record<VoidStatus, 'warning' | 'success' | 'destructive'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'destructive',
};

export function VoidStatusBadge({ status }: { status: VoidStatus }) {
  return (
    <Badge variant={VOID_VARIANT[status]}>{VOID_STATUS_LABELS[status]}</Badge>
  );
}

const MUTATION_VARIANT: Record<
  StockMutationType,
  'success' | 'destructive' | 'warning'
> = {
  MASUK: 'success',
  KELUAR: 'destructive',
  ADJUSTMENT: 'warning',
};

export function StockMutationBadge({ type }: { type: StockMutationType }) {
  return (
    <Badge variant={MUTATION_VARIANT[type]}>
      {STOCK_MUTATION_LABELS[type]}
    </Badge>
  );
}

export function GenderBadge({ gender }: { gender: Gender }) {
  return (
    <Badge variant={gender === 'LAKI_LAKI' ? 'default' : 'purple'}>
      {GENDER_LABELS[gender]}
    </Badge>
  );
}
