import {
  Activity,
  BarChart3,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  Network,
  Pill,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/types/api';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  roles: Role[];
  group: string;
  badgeKey?: 'voids' | 'lowStock' | 'prescriptions' | 'failedSync';
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'APOTEKER', 'KASIR', 'PASIEN'],
    group: 'Utama',
  },
  // Operasional Klinik
  {
    label: 'Antrian & Janji Temu',
    to: '/appointments',
    icon: CalendarClock,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'KASIR'],
    group: 'Layanan Klinis',
  },
  {
    label: 'Data Pasien',
    to: '/patients',
    icon: UserCheck,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'],
    group: 'Layanan Klinis',
  },
  {
    label: 'Dokter & Jadwal',
    to: '/doctors',
    icon: Stethoscope,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER', 'APOTEKER', 'KASIR', 'PASIEN'],
    group: 'Layanan Klinis',
  },
  // Farmasi
  {
    label: 'Antrian Resep',
    to: '/prescriptions',
    icon: ClipboardList,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'APOTEKER', 'DOKTER', 'KASIR'],
    group: 'Farmasi',
    badgeKey: 'prescriptions',
  },
  {
    label: 'Inventaris Obat',
    to: '/medicines',
    icon: Pill,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'APOTEKER', 'DOKTER', 'KASIR'],
    group: 'Farmasi',
    badgeKey: 'lowStock',
  },
  // Keuangan
  {
    label: 'Kasir & Tagihan',
    to: '/billings',
    icon: Receipt,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR'],
    group: 'Keuangan',
    badgeKey: 'voids',
  },
  {
    label: 'Laporan Keuangan',
    to: '/reports',
    icon: BarChart3,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR'],
    group: 'Keuangan',
  },
  // Portal Pasien
  {
    label: 'Janji Temu Saya',
    to: '/portal/appointments',
    icon: CalendarClock,
    roles: ['PASIEN'],
    group: 'Portal Pasien',
  },
  {
    label: 'Rekam Medis Saya',
    to: '/portal/medical-records',
    icon: Activity,
    roles: ['PASIEN'],
    group: 'Portal Pasien',
  },
  {
    label: 'Resep Obat Saya',
    to: '/portal/prescriptions',
    icon: FileText,
    roles: ['PASIEN'],
    group: 'Portal Pasien',
  },
  {
    label: 'Tagihan Saya',
    to: '/portal/billings',
    icon: CreditCard,
    roles: ['PASIEN'],
    group: 'Portal Pasien',
  },
  {
    label: 'Profil & Kartu Pasien',
    to: '/portal/profile',
    icon: ShieldCheck,
    roles: ['PASIEN'],
    group: 'Portal Pasien',
  },
  // Administrasi
  {
    label: 'BPJS & SATUSEHAT',
    to: '/integrations',
    icon: Network,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK'],
    group: 'Administrasi',
    badgeKey: 'failedSync',
  },
  {
    label: 'Manajemen Pengguna',
    to: '/users',
    icon: Users,
    roles: ['SUPER_ADMIN', 'ADMIN_KLINIK'],
    group: 'Administrasi',
  },
];

export function getNavGroupsForRole(role: Role): Array<{
  group: string;
  items: NavItem[];
}> {
  const allowed = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const groups = new Map<string, NavItem[]>();

  for (const item of allowed) {
    const existing = groups.get(item.group) ?? [];
    existing.push(item);
    groups.set(item.group, existing);
  }

  return Array.from(groups.entries()).map(([group, items]) => ({
    group,
    items,
  }));
}
