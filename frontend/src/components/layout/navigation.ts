import {
  Activity,
  BarChart3,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  Network,
  Pill,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/types/api';

export type NavBadgeKey =
  | 'voids'
  | 'lowStock'
  | 'prescriptions'
  | 'failedSync'
  | 'triagePending'
  | 'unbilledReady';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badgeKey?: NavBadgeKey;
  primary?: boolean;
  readOnly?: boolean;
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export const ROLE_NAV_GROUPS: Record<Role, NavGroup[]> = {
  SUPER_ADMIN: [
    {
      group: 'Ringkasan Eksekutif',
      items: [
        {
          label: 'Dashboard Eksekutif',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
      ],
    },
    {
      group: 'Administrasi & Sistem',
      items: [
        {
          label: 'Manajemen Pengguna',
          to: '/users',
          icon: Users,
        },
        {
          label: 'BPJS & SATUSEHAT',
          to: '/integrations',
          icon: Network,
          badgeKey: 'failedSync',
        },
        {
          label: 'Dokter & Jadwal',
          to: '/doctors',
          icon: CalendarRange,
        },
        {
          label: 'Laporan Keuangan',
          to: '/reports',
          icon: BarChart3,
        },
      ],
    },
    {
      group: 'Operasional Klinik',
      items: [
        {
          label: 'Loket Cepat',
          to: '/quick-checkin',
          icon: UserPlus,
        },
        {
          label: 'Antrean Hari Ini',
          to: '/appointments',
          icon: CalendarClock,
        },
        {
          label: 'Data Pasien',
          to: '/patients',
          icon: UserCheck,
        },
        {
          label: 'Triage Perawat',
          to: '/triage',
          icon: ClipboardCheck,
          badgeKey: 'triagePending',
        },
        {
          label: 'Antrean Resep',
          to: '/prescriptions',
          icon: ClipboardList,
          badgeKey: 'prescriptions',
        },
        {
          label: 'Inventaris Obat',
          to: '/medicines',
          icon: Pill,
          badgeKey: 'lowStock',
        },
        {
          label: 'Kasir & Tagihan',
          to: '/billings',
          icon: Receipt,
          badgeKey: 'voids',
        },
      ],
    },
  ],

  ADMIN_KLINIK: [
    {
      group: 'Ruang Kerja Loket',
      items: [
        {
          label: 'Dashboard Operasional',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'Loket Cepat',
          to: '/quick-checkin',
          icon: UserPlus,
          primary: true,
        },
        {
          label: 'Antrean Hari Ini',
          to: '/appointments',
          icon: CalendarClock,
        },
        {
          label: 'Data Pasien',
          to: '/patients',
          icon: UserCheck,
        },
      ],
    },
    {
      group: 'Persetujuan & Integrasi',
      items: [
        {
          label: 'Persetujuan Void',
          to: '/billings',
          icon: ShieldAlert,
          badgeKey: 'voids',
        },
        {
          label: 'Monitor BPJS & SATUSEHAT',
          to: '/integrations',
          icon: Network,
          badgeKey: 'failedSync',
        },
        {
          label: 'Laporan Keuangan',
          to: '/reports',
          icon: BarChart3,
        },
      ],
    },
    {
      group: 'Referensi Klinik',
      items: [
        {
          label: 'Triage Perawat',
          to: '/triage',
          icon: ClipboardCheck,
          badgeKey: 'triagePending',
        },
        {
          label: 'Jadwal Dokter',
          to: '/doctors',
          icon: CalendarRange,
          readOnly: true,
        },
      ],
    },
  ],

  PERAWAT: [
    {
      group: 'Ruang Kerja Perawat',
      items: [
        {
          label: 'Dashboard',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'Triage Perawat',
          to: '/triage',
          icon: ClipboardCheck,
          primary: true,
          badgeKey: 'triagePending',
        },
      ],
    },
    {
      group: 'Data Klinis',
      items: [
        {
          label: 'Antrean Hari Ini',
          to: '/appointments',
          icon: CalendarClock,
        },
        {
          label: 'Data Pasien',
          to: '/patients',
          icon: UserCheck,
        },
        {
          label: 'Jadwal Dokter',
          to: '/doctors',
          icon: CalendarRange,
          readOnly: true,
        },
      ],
    },
  ],

  DOKTER: [
    {
      group: 'Ruang Kerja Dokter',
      items: [
        {
          label: 'Dashboard',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'Cockpit Dokter',
          to: '/doctor-workbench',
          icon: Stethoscope,
          primary: true,
        },
      ],
    },
    {
      group: 'Riwayat & Referensi',
      items: [
        {
          label: 'Data Pasien',
          to: '/patients',
          icon: UserCheck,
        },
        {
          label: 'Antrean Saya',
          to: '/appointments',
          icon: CalendarClock,
        },
        {
          label: 'Resep Saya',
          to: '/prescriptions',
          icon: ClipboardList,
        },
        {
          label: 'Katalog Obat',
          to: '/medicines',
          icon: Pill,
          readOnly: true,
        },
      ],
    },
  ],

  APOTEKER: [
    {
      group: 'Ruang Kerja Farmasi',
      items: [
        {
          label: 'Dashboard',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'Antrean Resep',
          to: '/prescriptions',
          icon: ClipboardList,
          primary: true,
          badgeKey: 'prescriptions',
        },
        {
          label: 'Inventaris Obat',
          to: '/medicines',
          icon: Pill,
          badgeKey: 'lowStock',
        },
      ],
    },
    {
      group: 'Referensi',
      items: [
        {
          label: 'Jadwal Dokter',
          to: '/doctors',
          icon: CalendarRange,
          readOnly: true,
        },
      ],
    },
  ],

  KASIR: [
    {
      group: 'Ruang Kerja Kasir',
      items: [
        {
          label: 'Dashboard',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'Kasir POS & Tagihan',
          to: '/billings',
          icon: Receipt,
          primary: true,
          badgeKey: 'unbilledReady',
        },
        {
          label: 'Laporan Keuangan',
          to: '/reports',
          icon: BarChart3,
        },
      ],
    },
    {
      group: 'Referensi',
      items: [
        {
          label: 'Antrean Hari Ini',
          to: '/appointments',
          icon: CalendarClock,
          readOnly: true,
        },
      ],
    },
  ],

  PASIEN: [
    {
      group: 'Beranda',
      items: [
        {
          label: 'Dashboard',
          to: '/dashboard',
          icon: LayoutDashboard,
        },
      ],
    },
    {
      group: 'Layanan Saya',
      items: [
        {
          label: 'Janji Temu Saya',
          to: '/portal/appointments',
          icon: CalendarClock,
          primary: true,
        },
        {
          label: 'Cari Dokter & Jadwal',
          to: '/doctors',
          icon: CalendarRange,
        },
        {
          label: 'Rekam Medis Saya',
          to: '/portal/medical-records',
          icon: Activity,
        },
        {
          label: 'Resep Obat Saya',
          to: '/portal/prescriptions',
          icon: FileText,
        },
        {
          label: 'Tagihan Saya',
          to: '/portal/billings',
          icon: CreditCard,
        },
      ],
    },
    {
      group: 'Akun',
      items: [
        {
          label: 'Profil & Kartu Pasien',
          to: '/portal/profile',
          icon: ShieldCheck,
        },
      ],
    },
  ],
};

export function getNavGroupsForRole(role: Role): NavGroup[] {
  return ROLE_NAV_GROUPS[role] ?? ROLE_NAV_GROUPS.PASIEN;
}

export function getFlatNavItemsForRole(
  role: Role
): Array<NavItem & { group: string }> {
  return getNavGroupsForRole(role).flatMap((grp) =>
    grp.items.map((item) => ({ ...item, group: grp.group }))
  );
}

const FALLBACK_ROUTES: Array<{
  path: string;
  group: string;
  label: string;
  writeRoles: Role[];
}> = [
  { path: '/users', group: 'Administrasi', label: 'Manajemen Pengguna', writeRoles: ['SUPER_ADMIN'] },
  { path: '/integrations', group: 'Administrasi', label: 'BPJS & SATUSEHAT', writeRoles: ['SUPER_ADMIN', 'ADMIN_KLINIK'] },
  { path: '/doctors', group: 'Referensi Klinik', label: 'Dokter & Jadwal', writeRoles: ['SUPER_ADMIN', 'PASIEN'] },
  { path: '/reports', group: 'Keuangan', label: 'Laporan Keuangan', writeRoles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR'] },
  { path: '/quick-checkin', group: 'Loket', label: 'Loket Cepat', writeRoles: ['SUPER_ADMIN', 'ADMIN_KLINIK'] },
  { path: '/appointments', group: 'Layanan Klinis', label: 'Antrean Hari Ini', writeRoles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'] },
  { path: '/patients', group: 'Data Klinis', label: 'Data Pasien', writeRoles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'] },
  { path: '/triage', group: 'Layanan Klinis', label: 'Triage Perawat', writeRoles: ['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'] },
  { path: '/doctor-workbench', group: 'Ruang Kerja Dokter', label: 'Cockpit Dokter', writeRoles: ['DOKTER'] },
  { path: '/prescriptions', group: 'Farmasi', label: 'Antrean Resep', writeRoles: ['SUPER_ADMIN', 'APOTEKER', 'DOKTER'] },
  { path: '/medicines', group: 'Farmasi', label: 'Inventaris Obat', writeRoles: ['SUPER_ADMIN', 'APOTEKER'] },
  { path: '/billings', group: 'Keuangan', label: 'Kasir & Tagihan', writeRoles: ['SUPER_ADMIN', 'KASIR', 'ADMIN_KLINIK'] },
];

export function resolveBreadcrumb(
  pathname: string,
  role: Role
): { group: string; label: string; readOnly?: boolean } {
  const flat = getFlatNavItemsForRole(role);
  const exact = flat.find((item) => item.to === pathname);
  if (exact) {
    return {
      group: exact.group,
      label: exact.label,
      readOnly: exact.readOnly,
    };
  }

  if (pathname.startsWith('/patients/')) {
    return { group: 'Data Pasien', label: 'Detail Rekam Medis' };
  }
  if (pathname.startsWith('/consultation/')) {
    return { group: 'Ruang Kerja Dokter', label: 'Cockpit Dokter' };
  }

  const fallback = FALLBACK_ROUTES.find((r) => r.path === pathname);
  if (fallback) {
    return {
      group: fallback.group,
      label: fallback.label,
      readOnly: !fallback.writeRoles.includes(role),
    };
  }

  return { group: 'Klinik', label: 'Dashboard' };
}
