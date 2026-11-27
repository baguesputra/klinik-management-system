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
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Megaphone,
  Network,
  Pill,
  Receipt,
  RefreshCw,
  Server,
  ShieldAlert,
  Stethoscope,
  Tv,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { billingsApi } from '@/api/billings.api';
import { doctorsApi } from '@/api/doctors.api';
import { healthApi } from '@/api/health.api';
import { integrationsApi } from '@/api/integrations.api';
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
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import {
  AppointmentStatusBadge,
  PaymentStatusBadge,
  PrescriptionStatusBadge,
} from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Pusat Kendali Operasional khusus ADMIN_KLINIK:
 * Live patient pipeline hari ini, persetujuan Void 1-klik, & monitor BPJS/SATUSEHAT.
 */
export function AdminCommandCenter() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = getLocalDateKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const appointmentsQuery = useQuery({
    queryKey: ['dash-admin-appointments', today],
    queryFn: () => appointmentsApi.getAll({ date: today, limit: 100 }),
  });

  const voidPendingQuery = useQuery({
    queryKey: ['dash-admin-voids-pending'],
    queryFn: () => billingsApi.getVoidRequests({ status: 'PENDING', limit: 5 }),
  });

  const failedSyncQuery = useQuery({
    queryKey: ['dash-admin-failed-sync'],
    queryFn: () => integrationsApi.getLogs({ status: 'FAILED', limit: 4 }),
  });

  const callMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, { status: 'DIPANGGIL', callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(`Antrean #${apt.queueNumber} dipanggil.`);
      queryClient.invalidateQueries({ queryKey: ['dash-admin-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['sidebar-badge-triage'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const recallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, { callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(`Panggilan ulang #${apt.queueNumber} dikirim ke TV Antrean.`);
      queryClient.invalidateQueries({ queryKey: ['dash-admin-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const retrySyncMutation = useMutation({
    mutationFn: (logId: string) => integrationsApi.retryLog(logId),
    onSuccess: () => {
      toast.success('Sinkronisasi ulang berhasil dijalankan.');
      queryClient.invalidateQueries({ queryKey: ['dash-admin-failed-sync'] });
      queryClient.invalidateQueries({ queryKey: ['sidebar-badge-failed-sync'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const allToday = useMemo(
    () => appointmentsQuery.data?.data ?? [],
    [appointmentsQuery.data]
  );
  const nonCancelled = useMemo(
    () => allToday.filter((a) => a.status !== 'DIBATALKAN'),
    [allToday]
  );
  const activeToday = useMemo(
    () => nonCancelled.filter((a) => ['MENUNGGU', 'DIPANGGIL'].includes(a.status)),
    [nonCancelled]
  );

  const waitingCount = nonCancelled.filter((a) => a.status === 'MENUNGGU').length;
  const calledCount = nonCancelled.filter((a) => a.status === 'DIPANGGIL').length;
  const untriagedCount = activeToday.filter((a) => !a.triage).length;
  const readyForDoctorCount = activeToday.filter((a) => Boolean(a.triage)).length;
  const completedCount = nonCancelled.filter((a) => a.status === 'SELESAI').length;
  const bpjsCount = nonCancelled.filter((a) => Boolean(a.isBpjs)).length;

  const sortedAppointments = useMemo(() => {
    const rank = (status: string) => {
      if (status === 'DIPANGGIL') return 0;
      if (status === 'MENUNGGU') return 1;
      if (status === 'SELESAI') return 2;
      return 3;
    };
    return [...nonCancelled].sort((a, b) => rank(a.status) - rank(b.status));
  }, [nonCancelled]);

  const pendingVoids = voidPendingQuery.data?.data ?? [];
  const voidTotal = voidPendingQuery.data?.pagination?.total ?? 0;
  const failedLogs = failedSyncQuery.data?.data ?? [];
  const failedSyncTotal = failedSyncQuery.data?.pagination?.total ?? 0;

  const pipelineStages = [
    {
      label: 'Total Check-in',
      value: nonCancelled.length,
      hint: 'Kunjungan aktif hari ini',
      to: '/appointments',
      accent: 'border-cyan-200 bg-cyan-50/70 text-cyan-800',
    },
    {
      label: 'Belum Triage',
      value: untriagedCount,
      hint: 'Menunggu TTV perawat',
      to: '/triage',
      accent:
        untriagedCount > 0
          ? 'border-amber-200 bg-amber-50/70 text-amber-800'
          : 'border-slate-200 bg-slate-50 text-slate-700',
    },
    {
      label: 'Siap ke Dokter',
      value: readyForDoctorCount,
      hint: 'Triage selesai, menunggu poli',
      to: '/appointments',
      accent: 'border-teal-200 bg-teal-50/70 text-teal-800',
    },
    {
      label: 'Selesai Periksa',
      value: completedCount,
      hint: 'Menuju farmasi / kasir',
      to: '/appointments',
      accent: 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
    },
    {
      label: 'Peserta BPJS',
      value: bpjsCount,
      hint: 'Kunjungan PCare FKTP',
      to: '/appointments',
      accent: 'border-indigo-200 bg-indigo-50/70 text-indigo-800',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pusat Kendali Operasional"
        description={`Admin Klinik • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
            >
              <Tv className="h-4 w-4" />
              TV Antrean
            </Button>
            <Button onClick={() => navigate('/quick-checkin')}>
              <UserPlus className="h-4 w-4" />
              Loket Cepat
            </Button>
            <Button variant="outline" onClick={() => navigate('/appointments')}>
              <CalendarClock className="h-4 w-4" />
              Antrean Hari Ini
            </Button>
          </div>
        }
      />

      {/* Live Patient Journey Pipeline */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Alur Pasien Hari Ini</CardTitle>
          <span className="text-xs text-slate-500">Klik tahapan untuk membuka detail</span>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {pipelineStages.map((stage) => (
              <button
                key={stage.label}
                type="button"
                onClick={() => navigate(stage.to)}
                className={`rounded-xl border p-3.5 text-left transition-all hover:shadow-sm hover:-translate-y-0.5 cursor-pointer ${stage.accent}`}
              >
                <p className="text-xs font-semibold opacity-85 truncate">{stage.label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{stage.value}</p>
                <p className="mt-0.5 text-[11px] opacity-75 truncate">{stage.hint}</p>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Antrean Hari Ini"
          value={nonCancelled.length}
          subtitle={`${waitingCount} menunggu • ${calledCount} dipanggil`}
          icon={CalendarClock}
          tone="cyan"
          onClick={() => navigate('/appointments')}
        />
        <StatCard
          title="Belum Triage TTV"
          value={untriagedCount}
          subtitle="Perlu diperiksa perawat"
          icon={Activity}
          tone={untriagedCount > 0 ? 'amber' : 'slate'}
          onClick={() => navigate('/triage')}
        />
        <StatCard
          title="Persetujuan Void"
          value={voidTotal}
          subtitle="Menunggu keputusan admin"
          icon={ShieldAlert}
          tone={voidTotal > 0 ? 'rose' : 'slate'}
          onClick={() => navigate('/billings?tab=voids')}
        />
        <StatCard
          title="Gagal Sinkron BPJS/SS"
          value={failedSyncTotal}
          subtitle={
            failedSyncTotal > 0 ? 'Perlu retry sinkronisasi' : 'Semua sinkron lancar'
          }
          icon={Network}
          tone={failedSyncTotal > 0 ? 'rose' : 'emerald'}
          onClick={() => navigate('/integrations')}
        />
      </div>

      {/* 2-Column Action Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Antrean Hari Ini</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/appointments')}
            >
              Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {appointmentsQuery.isLoading ? (
              <Skeleton className="h-44 w-full" />
            ) : appointmentsQuery.isError ? (
              <ErrorState
                compact
                title="Gagal memuat antrean hari ini"
                message={getApiErrorMessage(appointmentsQuery.error)}
                onRetry={() => appointmentsQuery.refetch()}
              />
            ) : sortedAppointments.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Belum ada kunjungan terjadwal hari ini.
              </p>
            ) : (
              sortedAppointments.slice(0, 8).map((apt) => (
                <div
                  key={apt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-cyan-700 tabular-nums">
                        #{String(apt.queueNumber).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-slate-900 truncate">
                        {apt.patient.user.name}
                      </span>
                      <AppointmentStatusBadge status={apt.status} />
                      {apt.isBpjs && (
                        <Badge variant="indigo" className="text-[10px]">
                          BPJS
                        </Badge>
                      )}
                      {['MENUNGGU', 'DIPANGGIL'].includes(apt.status) && (
                        <Badge
                          variant={apt.triage ? 'teal' : 'warning'}
                          className="text-[10px]"
                        >
                          {apt.triage ? 'TTV Selesai' : 'Belum TTV'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {apt.doctor.user.name} • {formatDateTime(apt.date)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {apt.status === 'MENUNGGU' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={callMutation.isPending}
                        onClick={() => callMutation.mutate(apt.id)}
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        Panggil
                      </Button>
                    )}
                    {apt.status === 'DIPANGGIL' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={recallMutation.isPending}
                        onClick={() => recallMutation.mutate(apt.id)}
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        Panggil Ulang
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          {/* Inbox Persetujuan Void */}
          <Card className={voidTotal > 0 ? 'border-amber-200 bg-amber-50/30' : undefined}>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldAlert
                  className={`h-4 w-4 ${voidTotal > 0 ? 'text-amber-600' : 'text-slate-400'}`}
                />
                Inbox Persetujuan Void ({voidTotal})
              </CardTitle>
              <Button
                size="sm"
                variant={voidTotal > 0 ? 'default' : 'outline'}
                onClick={() => navigate('/billings?tab=voids')}
              >
                Tinjau di Void
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {voidPendingQuery.isLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : pendingVoids.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Tidak ada pengajuan void tertunda.
                </div>
              ) : (
                pendingVoids.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white border border-amber-200/80 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {v.payment.billing.invoiceNumber} —{' '}
                        {formatRupiah(v.payment.amount)}
                      </p>
                      <p className="text-slate-500 truncate">
                        {v.requester.name}: {v.reason}
                      </p>
                    </div>
                    <Badge variant="warning">Pending</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Monitor BPJS & SATUSEHAT */}
          <Card
            className={
              failedSyncTotal > 0 ? 'border-rose-200 bg-rose-50/20' : undefined
            }
          >
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Network
                  className={`h-4 w-4 ${failedSyncTotal > 0 ? 'text-rose-600' : 'text-cyan-600'}`}
                />
                Monitor BPJS &amp; SATUSEHAT
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate('/integrations')}
              >
                Pusat Integrasi
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {failedSyncQuery.isLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : failedLogs.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Seluruh sinkronisasi BPJS &amp; SATUSEHAT lancar.
                </div>
              ) : (
                failedLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-200/70 bg-white p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            log.provider === 'BPJS_PCARE' ? 'indigo' : 'default'
                          }
                          className="text-[10px]"
                        >
                          {log.provider === 'BPJS_PCARE'
                            ? 'BPJS PCare'
                            : 'SATUSEHAT'}
                        </Badge>
                        <span className="font-semibold text-slate-800 truncate">
                          {log.resourceType}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-500 truncate">
                        {log.errorMessage || 'Sinkronisasi gagal'}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={retrySyncMutation.isPending}
                      onClick={() => retrySyncMutation.mutate(log.id)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

/**
 * Dashboard Eksekutif khusus SUPER_ADMIN:
 * Omzet, Tren Pemasukan, Infrastruktur Server, Antrean Hari Ini, Void, Integrasi, & Stok.
 */
export function SuperAdminDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const today = getLocalDateKey();
  const currentMonth = getLocalMonthKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const healthQuery = useQuery({
    queryKey: ['dash-health'],
    queryFn: healthApi.check,
    refetchInterval: 60000,
    retry: false,
  });

  const dailyReportQuery = useQuery({
    queryKey: ['dash-daily-report', today],
    queryFn: () => billingsApi.getDailyReport(today),
  });

  const monthlyReportQuery = useQuery({
    queryKey: ['dash-monthly-report', currentMonth],
    queryFn: () => billingsApi.getMonthlyReport(currentMonth),
  });

  const appointmentsQuery = useQuery({
    queryKey: ['dash-sa-appointments', today],
    queryFn: () => appointmentsApi.getAll({ date: today, limit: 50 }),
  });

  const patientsQuery = useQuery({
    queryKey: ['dash-patients-count'],
    queryFn: () => patientsApi.getAll({ limit: 1 }),
  });

  const voidPendingQuery = useQuery({
    queryKey: ['dash-voids-pending'],
    queryFn: () => billingsApi.getVoidRequests({ status: 'PENDING', limit: 5 }),
  });

  const failedSyncQuery = useQuery({
    queryKey: ['dash-sa-failed-sync'],
    queryFn: () => integrationsApi.getLogs({ status: 'FAILED', limit: 4 }),
  });

  const medicinesLowQuery = useQuery({
    queryKey: ['dash-low-stock'],
    queryFn: () => medicinesApi.getAll({ isLowStock: 'true', limit: 5 }),
  });

  const saCallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, { status: 'DIPANGGIL', callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(`Antrean #${apt.queueNumber} dipanggil.`);
      queryClient.invalidateQueries({ queryKey: ['dash-sa-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const saRecallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, { callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(`Panggilan ulang #${apt.queueNumber} dikirim ke TV Antrean.`);
      queryClient.invalidateQueries({ queryKey: ['dash-sa-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const retrySyncMutation = useMutation({
    mutationFn: (logId: string) => integrationsApi.retryLog(logId),
    onSuccess: () => {
      toast.success('Sinkronisasi ulang berhasil dijalankan.');
      queryClient.invalidateQueries({ queryKey: ['dash-sa-failed-sync'] });
      queryClient.invalidateQueries({ queryKey: ['sidebar-badge-failed-sync'] });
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

  const appointments = (appointmentsQuery.data?.data ?? []).filter(
    (a) => a.status !== 'DIBATALKAN'
  );
  const patientsTotal = patientsQuery.data?.pagination?.total ?? 0;
  const pendingVoids = voidPendingQuery.data?.data ?? [];
  const voidTotal = voidPendingQuery.data?.pagination?.total ?? 0;
  const failedLogs = failedSyncQuery.data?.data ?? [];
  const failedSyncTotal = failedSyncQuery.data?.pagination?.total ?? 0;
  const lowStockMeds = medicinesLowQuery.data?.data ?? [];
  const lowStockTotal = medicinesLowQuery.data?.pagination?.total ?? 0;

  const attentionTotal = voidTotal + failedSyncTotal + lowStockTotal;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Eksekutif"
        description={`${user?.name ?? ROLE_LABELS.SUPER_ADMIN} • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
            >
              <Tv className="h-4 w-4" />
              TV Antrean
            </Button>
            <Button variant="outline" onClick={() => navigate('/integrations')}>
              <Network className="h-4 w-4" />
              Pusat Integrasi
            </Button>
            <Button onClick={() => navigate('/quick-checkin')}>
              <UserPlus className="h-4 w-4" />
              Loket Cepat
            </Button>
          </div>
        }
      />

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Pemasukan Hari Ini"
          value={formatRupiah(dailyReportQuery.data?.totalIncome ?? 0)}
          subtitle={`${dailyReportQuery.data?.totalTransactions ?? 0} transaksi hari ini`}
          icon={Banknote}
          tone="emerald"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Omzet Bulan Ini"
          value={formatRupiah(monthlyReportQuery.data?.totalIncome ?? 0)}
          subtitle={`Bulan ${currentMonth}`}
          icon={Receipt}
          tone="cyan"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Antrean Hari Ini"
          value={appointments.length}
          subtitle={`Total ${patientsTotal} pasien terdaftar`}
          icon={CalendarClock}
          tone="indigo"
          onClick={() => navigate('/appointments')}
        />
        <StatCard
          title="Perlu Perhatian"
          value={attentionTotal}
          subtitle={`${voidTotal} void · ${failedSyncTotal} sync · ${lowStockTotal} stok`}
          icon={ShieldAlert}
          tone={
            voidTotal + failedSyncTotal > 0
              ? 'rose'
              : lowStockTotal > 0
                ? 'amber'
                : 'emerald'
          }
          onClick={() => navigate('/integrations')}
        />
      </div>

      {/* Charts & Server Health */}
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

      {/* Operational Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Antrean Hari Ini</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/appointments')}
            >
              Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {appointmentsQuery.isLoading ? (
              <Skeleton className="h-44 w-full" />
            ) : appointmentsQuery.isError ? (
              <ErrorState
                compact
                title="Gagal memuat antrean hari ini"
                message={getApiErrorMessage(appointmentsQuery.error)}
                onRetry={() => appointmentsQuery.refetch()}
              />
            ) : appointments.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                Belum ada kunjungan hari ini.
              </p>
            ) : (
              appointments.slice(0, 6).map((apt) => (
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
                    {apt.status === 'MENUNGGU' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saCallMutation.isPending}
                        onClick={() => saCallMutation.mutate(apt.id)}
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        Panggil
                      </Button>
                    )}
                    {apt.status === 'DIPANGGIL' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saRecallMutation.isPending}
                        onClick={() => saRecallMutation.mutate(apt.id)}
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        Panggil Ulang
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {pendingVoids.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/30">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-amber-900 flex items-center gap-2 text-base">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  Menunggu Persetujuan Void ({voidTotal})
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
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {v.payment.billing.invoiceNumber} —{' '}
                        {formatRupiah(v.payment.amount)}
                      </p>
                      <p className="text-slate-500 truncate">
                        {v.requester.name}: {v.reason}
                      </p>
                    </div>
                    <Badge variant="warning">Pending</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {failedLogs.length > 0 && (
            <Card className="border-rose-200 bg-rose-50/20">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-rose-900 flex items-center gap-2 text-base">
                  <Network className="h-4 w-4 text-rose-600" />
                  Gagal Sinkron BPJS / SATUSEHAT ({failedSyncTotal})
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/integrations')}
                >
                  Buka Log
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {failedLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white border border-rose-200/70 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {log.provider} • {log.resourceType}
                      </p>
                      <p className="text-slate-500 truncate">
                        {log.errorMessage || 'Sinkronisasi gagal'}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={retrySyncMutation.isPending}
                      onClick={() => retrySyncMutation.mutate(log.id)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  </div>
                ))}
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
    </div>
  );
}

/**
 * Ruang Kerja Perawat (PERAWAT): Antrean Triage TTV hari ini, tanpa kebocoran widget obat.
 */
export function NurseDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const today = getLocalDateKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const appointmentsQuery = useQuery({
    queryKey: ['dash-nurse-appointments', today],
    queryFn: () => appointmentsApi.getAll({ date: today, limit: 50 }),
  });

  const doctorsQuery = useQuery({
    queryKey: ['dash-doctors-count'],
    queryFn: () => doctorsApi.getAll({ limit: 1 }),
  });

  const nurseCallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, { status: 'DIPANGGIL', callTarget: 'TRIAGE' }),
    onSuccess: (apt) => {
      toast.success(`Antrean #${apt.queueNumber} dipanggil.`);
      queryClient.invalidateQueries({ queryKey: ['dash-nurse-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['sidebar-badge-triage'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const nurseRecallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, { callTarget: 'TRIAGE' }),
    onSuccess: (apt) => {
      toast.success(`Panggilan ulang #${apt.queueNumber} dikirim ke TV Antrean.`);
      queryClient.invalidateQueries({ queryKey: ['dash-nurse-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const nonCancelled = useMemo(
    () =>
      (appointmentsQuery.data?.data ?? []).filter(
        (a) => a.status !== 'DIBATALKAN'
      ),
    [appointmentsQuery.data]
  );

  const untriagedActive = nonCancelled.filter(
    (a) => ['MENUNGGU', 'DIPANGGIL'].includes(a.status) && !a.triage
  );
  const triagedCount = nonCancelled.filter((a) => Boolean(a.triage)).length;

  const sortedTriageQueue = useMemo(() => {
    const score = (a: (typeof nonCancelled)[number]) => {
      const isActive = ['MENUNGGU', 'DIPANGGIL'].includes(a.status);
      if (isActive && !a.triage) return 0;
      if (isActive && a.triage) return 1;
      return 2;
    };
    return [...nonCancelled].sort((a, b) => score(a) - score(b));
  }, [nonCancelled]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ruang Kerja Perawat"
        description={`${user?.name ?? ROLE_LABELS.PERAWAT} • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <Button onClick={() => navigate('/triage')}>
            <ClipboardCheck className="h-4 w-4" />
            Buka Workbench Triage
          </Button>
        }
      />

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Antrean Hari Ini"
          value={nonCancelled.length}
          subtitle="Kunjungan aktif hari ini"
          icon={CalendarClock}
          tone="cyan"
          onClick={() => navigate('/appointments')}
        />
        <StatCard
          title="Belum Triage TTV"
          value={untriagedActive.length}
          subtitle="Segera isi tanda vital"
          icon={Activity}
          tone={untriagedActive.length > 0 ? 'amber' : 'slate'}
          onClick={() => navigate('/triage')}
        />
        <StatCard
          title="Sudah Triage"
          value={triagedCount}
          subtitle="Siap masuk poli dokter"
          icon={ClipboardCheck}
          tone="emerald"
          onClick={() => navigate('/triage')}
        />
        <StatCard
          title="Dokter Praktek"
          value={doctorsQuery.data?.pagination?.total ?? 0}
          subtitle="Lihat jadwal poli"
          icon={Users}
          tone="indigo"
          onClick={() => navigate('/doctors')}
        />
      </div>

      {/* Antrean Triage Hari Ini */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Antrean Triage Hari Ini</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => navigate('/triage')}>
            Semua di Workbench <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {appointmentsQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : appointmentsQuery.isError ? (
            <ErrorState
              compact
              title="Gagal memuat antrean triage"
              message={getApiErrorMessage(appointmentsQuery.error)}
              onRetry={() => appointmentsQuery.refetch()}
            />
          ) : sortedTriageQueue.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Belum ada pasien dalam antrean hari ini.
            </p>
          ) : (
            sortedTriageQueue.slice(0, 8).map((apt) => (
              <div
                key={apt.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-cyan-700 tabular-nums">
                      #{String(apt.queueNumber).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-slate-900 truncate">
                      {apt.patient.user.name}
                    </span>
                    <AppointmentStatusBadge status={apt.status} />
                    {apt.isBpjs && (
                      <Badge variant="indigo" className="text-[10px]">
                        BPJS
                      </Badge>
                    )}
                    <Badge
                      variant={apt.triage ? 'teal' : 'warning'}
                      className="text-[10px]"
                    >
                      {apt.triage ? 'TTV Selesai' : 'Belum TTV'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {apt.doctor.user.name} • {apt.complaint || 'Pemeriksaan umum'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {apt.status === 'MENUNGGU' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={nurseCallMutation.isPending}
                      onClick={() => nurseCallMutation.mutate(apt.id)}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil
                    </Button>
                  )}
                  {apt.status === 'DIPANGGIL' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={nurseRecallMutation.isPending}
                      onClick={() => nurseRecallMutation.mutate(apt.id)}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil Ulang
                    </Button>
                  )}
                  {['MENUNGGU', 'DIPANGGIL'].includes(apt.status) && (
                    <Button
                      size="sm"
                      variant={apt.triage ? 'outline' : 'default'}
                      onClick={() => navigate(`/triage?aptId=${apt.id}`)}
                    >
                      {apt.triage ? 'Edit TTV' : 'Triage TTV'}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Ruang Kerja Dokter (DOKTER): Antrean poli saya hari ini + ringkasan TTV langsung ke Cockpit.
 */
export function DoctorDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = getLocalDateKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const myDoctorQuery = useQuery({
    queryKey: ['dash-my-doctor'],
    queryFn: doctorsApi.getMe,
  });

  const appointmentsQuery = useQuery({
    queryKey: ['dash-doctor-appointments', myDoctorQuery.data?.id, today],
    queryFn: () =>
      appointmentsApi.getAll({
        date: today,
        doctorId: myDoctorQuery.data!.id,
        limit: 50,
      }),
    enabled: Boolean(myDoctorQuery.data?.id),
  });

  const doctorCallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, { status: 'DIPANGGIL', callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(`Antrean #${apt.queueNumber} dipanggil.`);
      queryClient.invalidateQueries({ queryKey: ['dash-doctor-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const doctorRecallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, { callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(`Panggilan ulang #${apt.queueNumber} dikirim ke TV Antrean.`);
      queryClient.invalidateQueries({ queryKey: ['dash-doctor-appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const nonCancelled = useMemo(
    () =>
      (appointmentsQuery.data?.data ?? []).filter(
        (a) => a.status !== 'DIBATALKAN'
      ),
    [appointmentsQuery.data]
  );

  const readyCount = nonCancelled.filter(
    (a) => ['MENUNGGU', 'DIPANGGIL'].includes(a.status) && Boolean(a.triage)
  ).length;
  const completedCount = nonCancelled.filter((a) => a.status === 'SELESAI').length;
  const myTodaySchedule = myDoctorQuery.data?.schedule?.[todayDayKey];

  const sortedDoctorQueue = useMemo(() => {
    const rank = (status: string) => {
      if (status === 'DIPANGGIL') return 0;
      if (status === 'MENUNGGU') return 1;
      return 2;
    };
    return [...nonCancelled].sort((a, b) => rank(a.status) - rank(b.status));
  }, [nonCancelled]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ruang Kerja Dokter"
        description={`${myDoctorQuery.data?.user?.name ?? ROLE_LABELS.DOKTER} • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <Button onClick={() => navigate('/doctor-workbench')}>
            <Stethoscope className="h-4 w-4" />
            Buka Cockpit Dokter
          </Button>
        }
      />

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Antrean Saya Hari Ini"
          value={nonCancelled.length}
          subtitle="Total pasien poli hari ini"
          icon={CalendarClock}
          tone="cyan"
          onClick={() => navigate('/doctor-workbench')}
        />
        <StatCard
          title="Siap Diperiksa"
          value={readyCount}
          subtitle="Sudah melewati triage TTV"
          icon={UserCheck}
          tone="emerald"
          onClick={() => navigate('/doctor-workbench')}
        />
        <StatCard
          title="Selesai Hari Ini"
          value={completedCount}
          subtitle="Konsultasi & rekam medis selesai"
          icon={CheckCircle2}
          tone="indigo"
          onClick={() => navigate('/appointments')}
        />
        <StatCard
          title="Jadwal Praktek Hari Ini"
          value={
            myTodaySchedule
              ? `${myTodaySchedule[0]}–${myTodaySchedule[1]}`
              : 'Libur'
          }
          subtitle={myDoctorQuery.data?.specialization ?? 'Profil Dokter'}
          icon={Stethoscope}
          tone="slate"
        />
      </div>

      {/* Daftar Pasien Hari Ini */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Daftar Pasien Hari Ini</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/doctor-workbench')}
          >
            Cockpit Lengkap <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {appointmentsQuery.isLoading || myDoctorQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : appointmentsQuery.isError ? (
            <ErrorState
              compact
              title="Gagal memuat antrean dokter"
              message={getApiErrorMessage(appointmentsQuery.error)}
              onRetry={() => appointmentsQuery.refetch()}
            />
          ) : sortedDoctorQueue.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Belum ada pasien terdaftar di poli Anda hari ini.
            </p>
          ) : (
            sortedDoctorQueue.slice(0, 8).map((apt) => (
              <div
                key={apt.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-cyan-700 tabular-nums">
                      #{String(apt.queueNumber).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-slate-900 truncate">
                      {apt.patient.user.name}
                    </span>
                    <AppointmentStatusBadge status={apt.status} />
                    {apt.isBpjs && (
                      <Badge variant="indigo" className="text-[10px]">
                        BPJS
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    Keluhan: {apt.complaint || '-'}
                  </p>
                  {apt.triage && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {apt.triage.bloodPressure && (
                        <Badge variant="outline" className="text-[10px]">
                          TD: {apt.triage.bloodPressure}
                        </Badge>
                      )}
                      {apt.triage.temperature && (
                        <Badge variant="outline" className="text-[10px]">
                          Suhu: {apt.triage.temperature}°C
                        </Badge>
                      )}
                      {apt.triage.spo2 && (
                        <Badge variant="outline" className="text-[10px]">
                          SpO2: {apt.triage.spo2}%
                        </Badge>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {apt.status === 'MENUNGGU' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={doctorCallMutation.isPending}
                      onClick={() => doctorCallMutation.mutate(apt.id)}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil
                    </Button>
                  )}
                  {apt.status === 'DIPANGGIL' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={doctorRecallMutation.isPending}
                      onClick={() => doctorRecallMutation.mutate(apt.id)}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil Ulang
                    </Button>
                  )}
                  {['MENUNGGU', 'DIPANGGIL'].includes(apt.status) && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => navigate(`/consultation/${apt.id}`)}
                    >
                      Buka di Cockpit
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Ruang Kerja Farmasi (APOTEKER): Antrean resep menunggu/diproses & stok menipis.
 */
export function PharmacistDashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const todayDayKey = getDayKeyFromDate(new Date());

  const rxPendingQuery = useQuery({
    queryKey: ['dash-pharma-rx-pending'],
    queryFn: () => prescriptionsApi.getAll({ status: 'MENUNGGU', limit: 6 }),
  });

  const rxProcessingQuery = useQuery({
    queryKey: ['dash-pharma-rx-processing'],
    queryFn: () => prescriptionsApi.getAll({ status: 'DIPROSES', limit: 1 }),
  });

  const medicinesLowQuery = useQuery({
    queryKey: ['dash-pharma-low-stock'],
    queryFn: () => medicinesApi.getAll({ isLowStock: 'true', limit: 6 }),
  });

  const medicinesActiveQuery = useQuery({
    queryKey: ['dash-pharma-active-count'],
    queryFn: () => medicinesApi.getAll({ isActive: 'true', limit: 1 }),
  });

  const pendingRx = rxPendingQuery.data?.data ?? [];
  const pendingRxTotal = rxPendingQuery.data?.pagination?.total ?? 0;
  const processingRxTotal = rxProcessingQuery.data?.pagination?.total ?? 0;
  const lowStockMeds = medicinesLowQuery.data?.data ?? [];
  const lowStockTotal = medicinesLowQuery.data?.pagination?.total ?? 0;
  const activeMedsTotal = medicinesActiveQuery.data?.pagination?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ruang Kerja Farmasi"
        description={`${user?.name ?? ROLE_LABELS.APOTEKER} • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => navigate('/prescriptions')}>
              <ClipboardList className="h-4 w-4" />
              Antrean Resep
            </Button>
            <Button variant="outline" onClick={() => navigate('/medicines')}>
              <Pill className="h-4 w-4" />
              Inventaris Obat
            </Button>
          </div>
        }
      />

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Resep Menunggu"
          value={pendingRxTotal}
          subtitle="Siap disiapkan apoteker"
          icon={ClipboardList}
          tone="amber"
          onClick={() => navigate('/prescriptions')}
        />
        <StatCard
          title="Sedang Diproses"
          value={processingRxTotal}
          subtitle="Dalam peracikan / pengemasan"
          icon={Activity}
          tone="cyan"
          onClick={() => navigate('/prescriptions')}
        />
        <StatCard
          title="Obat Stok Menipis"
          value={lowStockTotal}
          subtitle="Stok <= batas minimum"
          icon={Pill}
          tone={lowStockTotal > 0 ? 'rose' : 'slate'}
          onClick={() => navigate('/medicines')}
        />
        <StatCard
          title="Total Katalog Obat"
          value={activeMedsTotal}
          subtitle="Item obat aktif di apotek"
          icon={Pill}
          tone="emerald"
          onClick={() => navigate('/medicines')}
        />
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Antrean Resep Menunggu</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/prescriptions')}
            >
              Buka Farmasi <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {rxPendingQuery.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : rxPendingQuery.isError ? (
              <ErrorState
                compact
                title="Gagal memuat antrean resep"
                message={getApiErrorMessage(rxPendingQuery.error)}
                onRetry={() => rxPendingQuery.refetch()}
              />
            ) : pendingRx.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Semua resep sudah diproses.
              </p>
            ) : (
              pendingRx.map((rx) => (
                <div
                  key={rx.id}
                  onClick={() => navigate('/prescriptions')}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm hover:bg-slate-50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {rx.medicalRecord.appointment.patient.user.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {rx.items.length} item obat •{' '}
                      {rx.medicalRecord.appointment.doctor.user.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PrescriptionStatusBadge status={rx.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('/prescriptions');
                      }}
                    >
                      Proses
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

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
            {medicinesLowQuery.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : lowStockMeds.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Seluruh stok obat dalam kondisi aman.
              </p>
            ) : (
              lowStockMeds.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate('/medicines')}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm hover:bg-slate-50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{m.name}</p>
                    <p className="text-xs text-slate-500 truncate">{m.category}</p>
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
  );
}

/**
 * Ruang Kerja Kasir (KASIR): Pemasukan, pasien siap ditagih hari ini, & tagihan terbaru.
 */
export function CashierDashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const today = getLocalDateKey();
  const currentMonth = getLocalMonthKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const dailyReportQuery = useQuery({
    queryKey: ['dash-kasir-daily', today],
    queryFn: () => billingsApi.getDailyReport(today),
  });

  const monthlyReportQuery = useQuery({
    queryKey: ['dash-kasir-monthly', currentMonth],
    queryFn: () => billingsApi.getMonthlyReport(currentMonth),
  });

  const completedTodayQuery = useQuery({
    queryKey: ['dash-kasir-ready', today],
    queryFn: () =>
      appointmentsApi.getAll({ date: today, status: 'SELESAI', limit: 50 }),
  });

  const unpaidCountQuery = useQuery({
    queryKey: ['dash-kasir-unpaid-count'],
    queryFn: () => billingsApi.getAll({ paymentStatus: 'BELUM_BAYAR', limit: 1 }),
  });

  const recentBillingsQuery = useQuery({
    queryKey: ['dash-kasir-billings'],
    queryFn: () => billingsApi.getAll({ limit: 6 }),
  });

  const unbilledToday = useMemo(
    () => (completedTodayQuery.data?.data ?? []).filter((apt) => !apt.billing),
    [completedTodayQuery.data]
  );
  const unpaidCount = unpaidCountQuery.data?.pagination?.total ?? 0;
  const recentBillings = recentBillingsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ruang Kerja Kasir"
        description={`${user?.name ?? ROLE_LABELS.KASIR} • ${DAY_LABELS_ID[todayDayKey]}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => navigate('/billings')}>
              <Receipt className="h-4 w-4" />
              Buka Kasir POS
            </Button>
            <Button variant="outline" onClick={() => navigate('/reports')}>
              <Banknote className="h-4 w-4" />
              Laporan Keuangan
            </Button>
          </div>
        }
      />

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Pemasukan Hari Ini"
          value={formatRupiah(dailyReportQuery.data?.totalIncome ?? 0)}
          subtitle={`${dailyReportQuery.data?.totalTransactions ?? 0} transaksi hari ini`}
          icon={Banknote}
          tone="emerald"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Omzet Bulan Ini"
          value={formatRupiah(monthlyReportQuery.data?.totalIncome ?? 0)}
          subtitle={`Bulan ${currentMonth}`}
          icon={Receipt}
          tone="cyan"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Siap Ditagih Hari Ini"
          value={unbilledToday.length}
          subtitle="Selesai periksa, belum invoice"
          icon={UserCheck}
          tone={unbilledToday.length > 0 ? 'amber' : 'slate'}
          onClick={() => navigate('/billings')}
        />
        <StatCard
          title="Tagihan Belum Lunas"
          value={unpaidCount}
          subtitle="Menunggu pelunasan pasien"
          icon={Receipt}
          tone={unpaidCount > 0 ? 'rose' : 'slate'}
          onClick={() => navigate('/billings')}
        />
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Pasien Siap Bayar Hari Ini</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/billings')}
            >
              Kasir POS <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {completedTodayQuery.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : completedTodayQuery.isError ? (
              <ErrorState
                compact
                title="Gagal memuat daftar siap bayar"
                message={getApiErrorMessage(completedTodayQuery.error)}
                onRetry={() => completedTodayQuery.refetch()}
              />
            ) : unbilledToday.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Semua kunjungan selesai hari ini sudah dibuatkan tagihan.
              </p>
            ) : (
              unbilledToday.slice(0, 6).map((apt) => (
                <div
                  key={apt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-cyan-700 tabular-nums">
                        #{String(apt.queueNumber).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-slate-900 truncate">
                        {apt.patient.user.name}
                      </span>
                      {apt.isBpjs && (
                        <Badge variant="indigo" className="text-[10px]">
                          BPJS
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {apt.patient.medicalRecordNo} • {apt.doctor.user.name}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => navigate(`/billings?createFor=${apt.id}`)}
                  >
                    Buat Tagihan
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tagihan Terbaru</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/billings')}
            >
              Semua Tagihan <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentBillingsQuery.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : recentBillings.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Belum ada tagihan tercatat.
              </p>
            ) : (
              recentBillings.map((b) => (
                <div
                  key={b.id}
                  onClick={() => navigate(`/billings?invoice=${b.invoiceNumber}`)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm hover:bg-slate-50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-slate-900 truncate">
                      {b.invoiceNumber} — {b.appointment.patient.user.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Total: {formatRupiah(b.totalAmount)} • Dibayar:{' '}
                      {formatRupiah(b.paidAmount)}
                    </p>
                  </div>
                  <PaymentStatusBadge status={b.paymentStatus} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
