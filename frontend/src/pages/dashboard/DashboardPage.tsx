import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
  ClipboardList,
  CreditCard,
  Megaphone,
  Pill,
  Receipt,
  Server,
  ShieldAlert,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { billingsApi } from '@/api/billings.api';
import { doctorsApi } from '@/api/doctors.api';
import { healthApi } from '@/api/health.api';
import { medicinesApi } from '@/api/medicines.api';
import { patientsApi } from '@/api/patients.api';
import { prescriptionsApi } from '@/api/prescriptions.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  DAY_LABELS_ID,
  formatDateTime,
  formatRupiah,
  getDayKeyFromDate,
  getLocalDateKey,
  getLocalMonthKey,
  ROLE_LABELS,
} from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import {
  AppointmentStatusBadge,
  PaymentStatusBadge,
  PrescriptionStatusBadge,
} from '@/components/shared/StatusBadge';
import {
  PatientOnboardingCard,
  useMyPatientProfile,
} from '@/pages/patient-portal/PatientPortalViews';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'PASIEN';

  if (role === 'PASIEN') {
    return <PatientDashboard />;
  }

  return <StaffDashboard />;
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
          title="Antrian Aktif"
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

function StaffDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'ADMIN_KLINIK';

  const today = getLocalDateKey();
  const currentMonth = getLocalMonthKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const canSeeFinance = ['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR'].includes(role);
  const canSeeAppointments = [
    'SUPER_ADMIN',
    'ADMIN_KLINIK',
    'DOKTER',
    'KASIR',
  ].includes(role);
  const canSeePatients = ['SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'].includes(role);
  const canSeeRx = [
    'SUPER_ADMIN',
    'ADMIN_KLINIK',
    'APOTEKER',
    'DOKTER',
  ].includes(role);
  const canSeeVoids = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(role);

  const healthQuery = useQuery({
    queryKey: ['dash-health'],
    queryFn: healthApi.check,
    enabled: role === 'SUPER_ADMIN',
    refetchInterval: 60000,
    retry: false,
  });

  const dailyReportQuery = useQuery({
    queryKey: ['dash-daily-report', today],
    queryFn: () => billingsApi.getDailyReport(today),
    enabled: canSeeFinance,
  });

  const monthlyReportQuery = useQuery({
    queryKey: ['dash-monthly-report', currentMonth],
    queryFn: () => billingsApi.getMonthlyReport(currentMonth),
    enabled: role === 'SUPER_ADMIN' || role === 'KASIR',
  });

  const myDoctorQuery = useQuery({
    queryKey: ['dash-my-doctor'],
    queryFn: doctorsApi.getMe,
    enabled: role === 'DOKTER',
  });

  const appointmentsQuery = useQuery({
    queryKey: ['dash-appointments', role, myDoctorQuery.data?.id],
    queryFn: () =>
      appointmentsApi.getAll({
        limit: 8,
        ...(role === 'DOKTER' && myDoctorQuery.data?.id
          ? { doctorId: myDoctorQuery.data.id }
          : {}),
      }),
    enabled:
      canSeeAppointments && (role !== 'DOKTER' || Boolean(myDoctorQuery.data?.id)),
  });

  const patientsQuery = useQuery({
    queryKey: ['dash-patients-count'],
    queryFn: () => patientsApi.getAll({ limit: 1 }),
    enabled: canSeePatients,
  });

  const doctorsQuery = useQuery({
    queryKey: ['dash-doctors-count'],
    queryFn: () => doctorsApi.getAll({ limit: 1 }),
  });

  const medicinesLowQuery = useQuery({
    queryKey: ['dash-low-stock'],
    queryFn: () => medicinesApi.getAll({ isLowStock: 'true', limit: 6 }),
  });

  const rxPendingQuery = useQuery({
    queryKey: ['dash-rx-pending'],
    queryFn: () => prescriptionsApi.getAll({ status: 'MENUNGGU', limit: 6 }),
    enabled: canSeeRx,
  });

  const voidPendingQuery = useQuery({
    queryKey: ['dash-voids-pending'],
    queryFn: () => billingsApi.getVoidRequests({ status: 'PENDING', limit: 5 }),
    enabled: canSeeVoids,
  });

  const callMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, { status: 'DIPANGGIL' }),
    onSuccess: (apt) => {
      toast.success(`Antrian #${apt.queueNumber} dipanggil.`);
      queryClient.invalidateQueries({ queryKey: ['dash-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const monthlyChartData = useMemo(() => {
    const map = monthlyReportQuery.data?.byDay ?? {};
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, val]) => ({
        tgl: day.slice(8, 10),
        total: Number(val),
      }));
  }, [monthlyReportQuery.data]);

  const appointments = appointmentsQuery.data?.data ?? [];
  const lowStockMeds = medicinesLowQuery.data?.data ?? [];
  const pendingRx = rxPendingQuery.data?.data ?? [];
  const pendingVoids = voidPendingQuery.data?.data ?? [];
  const myTodaySchedule = myDoctorQuery.data?.schedule?.[todayDayKey];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Selamat Datang, ${user?.name}`}
        description={`Ringkasan operasional ${ROLE_LABELS[role]} • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(role) && (
              <Button onClick={() => navigate('/appointments')}>
                <CalendarClock className="h-4 w-4" />
                Kelola Antrian
              </Button>
            )}
            {role === 'DOKTER' && (
              <Button onClick={() => navigate('/appointments')}>
                <Stethoscope className="h-4 w-4" />
                Daftar Pasien Saya
              </Button>
            )}
            {role === 'APOTEKER' && (
              <Button onClick={() => navigate('/prescriptions')}>
                <ClipboardList className="h-4 w-4" />
                Antrian Resep
              </Button>
            )}
            {role === 'KASIR' && (
              <Button onClick={() => navigate('/billings')}>
                <Receipt className="h-4 w-4" />
                Buka Kasir POS
              </Button>
            )}
          </div>
        }
      />

      {/* TOP KPI GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {canSeeFinance && (
          <StatCard
            title="Pemasukan Hari Ini"
            value={formatRupiah(dailyReportQuery.data?.totalIncome ?? 0)}
            subtitle={`${dailyReportQuery.data?.totalTransactions ?? 0} transaksi hari ini`}
            icon={Banknote}
            tone="emerald"
            onClick={() => navigate('/reports')}
          />
        )}

        {(role === 'SUPER_ADMIN' || role === 'KASIR') && (
          <StatCard
            title="Omzet Bulan Ini"
            value={formatRupiah(monthlyReportQuery.data?.totalIncome ?? 0)}
            subtitle={`Bulan ${currentMonth}`}
            icon={Receipt}
            tone="cyan"
            onClick={() => navigate('/reports')}
          />
        )}

        {canSeePatients && (
          <StatCard
            title="Pasien Terdaftar"
            value={patientsQuery.data?.pagination.total ?? 0}
            subtitle="Database rekam medis"
            icon={UserCheck}
            tone="indigo"
            onClick={() => navigate('/patients')}
          />
        )}

        {role === 'DOKTER' && (
          <StatCard
            title="Jadwal Praktek Hari Ini"
            value={
              myTodaySchedule
                ? `${myTodaySchedule[0]}–${myTodaySchedule[1]}`
                : 'Libur'
            }
            subtitle={myDoctorQuery.data?.specialization ?? 'Profil Dokter'}
            icon={Stethoscope}
            tone="cyan"
          />
        )}

        {canSeeRx && (
          <StatCard
            title="Resep Menunggu Farmasi"
            value={rxPendingQuery.data?.pagination.total ?? 0}
            subtitle="Siap diproses apoteker"
            icon={ClipboardList}
            tone="amber"
            onClick={() => navigate('/prescriptions')}
          />
        )}

        <StatCard
          title="Obat Stok Menipis"
          value={medicinesLowQuery.data?.pagination.total ?? 0}
          subtitle="Stok <= minimum"
          icon={Pill}
          tone={
            (medicinesLowQuery.data?.pagination.total ?? 0) > 0
              ? 'rose'
              : 'slate'
          }
          onClick={() => navigate('/medicines')}
        />

        {role === 'ADMIN_KLINIK' && (
          <StatCard
            title="Dokter Aktif"
            value={doctorsQuery.data?.pagination.total ?? 0}
            subtitle="Lihat jadwal praktek"
            icon={Users}
            tone="cyan"
            onClick={() => navigate('/doctors')}
          />
        )}
      </div>

      {/* SUPER ADMIN CHARTS + HEALTH */}
      {role === 'SUPER_ADMIN' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8">
            <CardHeader>
              <CardTitle>Tren Pemasukan Bulan Ini ({currentMonth})</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {monthlyChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  Belum ada data pemasukan bulan ini.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyChartData}>
                    <defs>
                      <linearGradient id="dashGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0891b2" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#0891b2" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="tgl" tick={{ fontSize: 12 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                    />
                    <Tooltip
                      formatter={(val) => [
                        formatRupiah(Number(val)),
                        'Pemasukan',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#0891b2"
                      strokeWidth={2.5}
                      fill="url(#dashGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server className="h-4 w-4 text-cyan-600" />
                Status Infrastruktur Server
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {healthQuery.isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : healthQuery.data ? (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                    <span className="text-slate-600">Status API</span>
                    <Badge
                      variant={
                        healthQuery.data.status === 'ok'
                          ? 'success'
                          : 'destructive'
                      }
                    >
                      {healthQuery.data.status.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                    <span className="text-slate-600">PostgreSQL Database</span>
                    <Badge
                      variant={
                        healthQuery.data.services.database === 'ok'
                          ? 'success'
                          : 'destructive'
                      }
                    >
                      {healthQuery.data.services.database === 'ok'
                        ? 'Terhubung'
                        : 'Error'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                    <span className="text-slate-600">Redis Cache &amp; Token</span>
                    <Badge
                      variant={
                        healthQuery.data.services.redis === 'ok'
                          ? 'success'
                          : 'destructive'
                      }
                    >
                      {healthQuery.data.services.redis === 'ok'
                        ? 'Terhubung'
                        : 'Error'}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-xs text-slate-400 pt-1">
                    <span>Uptime: {healthQuery.data.uptime}</span>
                    <span>Respon: {healthQuery.data.responseTime}</span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-rose-600">
                  Gagal memuat status kesehatan server.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* OPERATIONAL PANELS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canSeeAppointments && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Antrian &amp; Kunjungan Terbaru</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/appointments')}
              >
                Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {appointments.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">
                  Belum ada data kunjungan.
                </p>
              ) : (
                appointments.slice(0, 5).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-cyan-700 tabular-nums">
                          #{String(apt.queueNumber).padStart(2, '0')}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">
                          {apt.patient.user.name}
                        </span>
                        <AppointmentStatusBadge status={apt.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {apt.doctor.user.name} • {formatDateTime(apt.date)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {apt.status === 'MENUNGGU' &&
                        ['SUPER_ADMIN', 'ADMIN_KLINIK', 'DOKTER'].includes(
                          role
                        ) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => callMutation.mutate(apt.id)}
                          >
                            <Megaphone className="h-3.5 w-3.5" />
                            Panggil
                          </Button>
                        )}
                      {role === 'DOKTER' &&
                        ['MENUNGGU', 'DIPANGGIL'].includes(apt.status) && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => navigate(`/consultation/${apt.id}`)}
                          >
                            Konsultasi
                          </Button>
                        )}
                      {role === 'KASIR' &&
                        apt.status === 'SELESAI' &&
                        !apt.billing && (
                          <Button
                            size="sm"
                            onClick={() =>
                              navigate(`/billings?createFor=${apt.id}`)
                            }
                          >
                            Buat Tagihan
                          </Button>
                        )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {/* RIGHT OPERATIONAL LIST */}
        <div className="space-y-6">
          {canSeeVoids && pendingVoids.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/30">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-amber-900 flex items-center gap-2 text-base">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  Menunggu Persetujuan Void ({pendingVoids.length})
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/billings?tab=voids')}
                >
                  Tinjau
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {pendingVoids.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-xl bg-white border border-amber-200/80 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {v.payment.billing.invoiceNumber} —{' '}
                        {formatRupiah(v.payment.amount)}
                      </p>
                      <p className="text-slate-500 truncate max-w-xs">
                        {v.requester.name}: {v.reason}
                      </p>
                    </div>
                    <Badge variant="warning">Pending</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {canSeeRx && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Resep Menunggu Penyiapan</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/prescriptions')}
                >
                  Buka Farmasi <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {pendingRx.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    Semua resep sudah diproses.
                  </p>
                ) : (
                  pendingRx.map((rx) => (
                    <div
                      key={rx.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {rx.medicalRecord.appointment.patient.user.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {rx.items.length} item obat •{' '}
                          {rx.medicalRecord.appointment.doctor.user.name}
                        </p>
                      </div>
                      <PrescriptionStatusBadge status={rx.status} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Peringatan Stok Obat Menipis</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/medicines')}
              >
                Inventaris <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {lowStockMeds.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">
                  Seluruh stok obat dalam kondisi aman.
                </p>
              ) : (
                lowStockMeds.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.category}</p>
                    </div>
                    <Badge variant="warning">
                      Sisa {m.stock} / min {m.minStock} {m.unit}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* KASIR PENDING BILLINGS SNAPSHOT */}
      {role === 'KASIR' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tagihan Aktif</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/billings')}
            >
              Semua Tagihan <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            <KasirSnapshot />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function KasirSnapshot() {
  const navigate = useNavigate();
  const billingsQuery = useQuery({
    queryKey: ['dash-kasir-billings'],
    queryFn: () => billingsApi.getAll({ limit: 5 }),
  });

  const list = billingsQuery.data?.data ?? [];
  if (billingsQuery.isLoading) return <Skeleton className="h-24 w-full" />;
  if (list.length === 0) {
    return (
      <p className="text-sm text-slate-500 text-center py-4">
        Belum ada tagihan.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {list.map((b) => (
        <div
          key={b.id}
          onClick={() => navigate(`/billings?invoice=${b.invoiceNumber}`)}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm hover:bg-slate-50 cursor-pointer"
        >
          <div>
            <p className="font-mono text-xs font-bold text-slate-900">
              {b.invoiceNumber} — {b.appointment.patient.user.name}
            </p>
            <p className="text-xs text-slate-500">
              Total: {formatRupiah(b.totalAmount)} • Dibayar:{' '}
              {formatRupiah(b.paidAmount)}
            </p>
          </div>
          <PaymentStatusBadge status={b.paymentStatus} />
        </div>
      ))}
    </div>
  );
}
