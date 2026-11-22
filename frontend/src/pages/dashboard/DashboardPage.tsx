import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CreditCard,
  Pill,
} from 'lucide-react';
import { appointmentsApi } from '@/api/appointments.api';
import { billingsApi } from '@/api/billings.api';
import { prescriptionsApi } from '@/api/prescriptions.api';
import { formatDateTime } from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { AppointmentStatusBadge } from '@/components/shared/StatusBadge';
import {
  PatientOnboardingCard,
  useMyPatientProfile,
} from '@/pages/patient-portal/PatientPortalViews';
import {
  AdminCommandCenter,
  CashierDashboard,
  DoctorDashboard,
  NurseDashboard,
  PharmacistDashboard,
  SuperAdminDashboard,
} from '@/pages/dashboard/RoleDashboards';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'PASIEN';

  switch (role) {
    case 'SUPER_ADMIN':
      return <SuperAdminDashboard />;
    case 'ADMIN_KLINIK':
      return <AdminCommandCenter />;
    case 'PERAWAT':
      return <NurseDashboard />;
    case 'DOKTER':
      return <DoctorDashboard />;
    case 'APOTEKER':
      return <PharmacistDashboard />;
    case 'KASIR':
      return <CashierDashboard />;
    case 'PASIEN':
    default:
      return <PatientDashboard />;
  }
}

function PatientDashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const profileQuery = useMyPatientProfile();

  const myAppointmentsQuery = useQuery({
    queryKey: ['dash-my-appointments'],
    queryFn: () => appointmentsApi.getMy({ limit: 5 }),
    enabled: Boolean(profileQuery.data),
  });

  const myBillingsQuery = useQuery({
    queryKey: ['dash-my-billings'],
    queryFn: () => billingsApi.getMy({ limit: 5 }),
    enabled: Boolean(profileQuery.data),
  });

  const myRxQuery = useQuery({
    queryKey: ['dash-my-rx'],
    queryFn: () => prescriptionsApi.getMy({ limit: 5 }),
    enabled: Boolean(profileQuery.data),
  });

  if (profileQuery.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (profileQuery.isMissingProfile) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Selamat Datang, ${user?.name}`}
          description="Portal Layanan Mandiri Pasien Klinik Management System"
        />
        <PatientOnboardingCard />
      </div>
    );
  }

  const patient = profileQuery.data;
  const appointments = myAppointmentsQuery.data?.data ?? [];
  const activeApt = appointments.find((a) =>
    ['MENUNGGU', 'DIPANGGIL'].includes(a.status)
  );
  const unpaidBillings = (myBillingsQuery.data?.data ?? []).filter(
    (b) => b.paymentStatus !== 'LUNAS'
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${user?.name}`}
        description={`No. Rekam Medis: ${patient?.medicalRecordNo ?? '-'} • Portal Pasien`}
        actions={
          <Button onClick={() => navigate('/portal/appointments')}>
            <CalendarClock className="h-4 w-4" />
            Pesan Janji Temu
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Antrean Aktif"
          value={
            activeApt
              ? `#${String(activeApt.queueNumber).padStart(2, '0')}`
              : 'Tidak Ada'
          }
          subtitle={activeApt ? activeApt.doctor.user.name : 'Siap daftar baru'}
          icon={CalendarClock}
          tone="cyan"
          onClick={() => navigate('/portal/appointments')}
        />
        <StatCard
          title="Total Kunjungan"
          value={myAppointmentsQuery.data?.pagination.total ?? 0}
          subtitle="Riwayat janji temu"
          icon={Activity}
          tone="indigo"
          onClick={() => navigate('/portal/medical-records')}
        />
        <StatCard
          title="Resep Obat"
          value={myRxQuery.data?.pagination.total ?? 0}
          subtitle="Lihat aturan minum"
          icon={Pill}
          tone="emerald"
          onClick={() => navigate('/portal/prescriptions')}
        />
        <StatCard
          title="Tagihan Belum Lunas"
          value={unpaidBillings.length}
          subtitle="Lihat & unduh PDF"
          icon={CreditCard}
          tone={unpaidBillings.length > 0 ? 'rose' : 'slate'}
          onClick={() => navigate('/portal/billings')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Kunjungan Terbaru</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/portal/appointments')}
            >
              Semua <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {appointments.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                Belum ada riwayat janji temu.
              </p>
            ) : (
              appointments.slice(0, 4).map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      #{String(apt.queueNumber).padStart(2, '0')} —{' '}
                      {apt.doctor.user.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(apt.date)}
                    </p>
                  </div>
                  <AppointmentStatusBadge status={apt.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Kartu Pasien Ringkas</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/portal/profile')}
            >
              Detail <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-xl bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs text-cyan-300">No. Rekam Medis</p>
                <p className="font-mono text-lg font-bold">
                  {patient?.medicalRecordNo}
                </p>
              </div>
              <Badge variant="default">
                Gol. Darah: {patient?.bloodType || '-'}
              </Badge>
            </div>
            {patient?.allergies && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>Alergi tercatat: {patient.allergies}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
