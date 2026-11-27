import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  HeartPulse,
  Hospital,
  Network,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  Trash2,
  UserCheck,
  Wifi,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { integrationsApi } from '@/api/integrations.api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadOnlyBanner } from '@/components/shared/ReadOnlyBanner';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getApiErrorMessage } from '@/lib/axios';
import { formatDateTime, getLocalDateKey } from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import type {
  Appointment,
  BpjsPesertaInfo,
  IntegrationConfig,
  IntegrationMode,
  IntegrationProvider,
  IntegrationSyncLog,
  Poli,
  SyncStatus,
} from '@/types/api';

const MODE_LABELS: Record<IntegrationMode, { label: string; variant: 'warning' | 'indigo' | 'success' }> = {
  MOCK: { label: 'Mode Simulator', variant: 'warning' },
  SANDBOX: { label: 'Mode Sandbox / Staging', variant: 'indigo' },
  PRODUCTION: { label: 'Mode Produksi Live', variant: 'success' },
};

const SYNC_STATUS_BADGE: Record<SyncStatus, { label: string; variant: 'success' | 'destructive' | 'warning' }> = {
  SUCCESS: { label: 'Sukses', variant: 'success' },
  FAILED: { label: 'Gagal', variant: 'destructive' },
  PENDING: { label: 'Menunggu', variant: 'warning' },
};

const PROVIDER_META: Record<
  IntegrationProvider,
  { title: string; subtitle: string; badge: string }
> = {
  SATUSEHAT: {
    title: 'Kemenkes SATUSEHAT (FHIR R4)',
    subtitle: 'Pertukaran data IHS Pasien/Nakes, Encounter, Condition, Observation & Resep KFA.',
    badge: 'HL7 FHIR R4',
  },
  BPJS_PCARE: {
    title: 'BPJS Kesehatan Klinik Pratama (PCare)',
    subtitle: 'Verifikasi kepesertaan JKN, Pendaftaran, Kunjungan FKTP & Antrean Online Mobile JKN.',
    badge: 'PCare + Antrean FKTP v2',
  },
};

function ReadinessBar({
  label,
  current,
  total,
}: {
  label: string;
  current: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900 tabular-nums">
          {current}/{total} ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-teal-500 transition-all"
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

export function IntegrationsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [activeTab, setActiveTab] = useState('overview');

  // ── Log Filters & Drawer State ────────────────────────
  const [logPage, setLogPage] = useState(1);
  const [logSearch, setLogSearch] = useState('');
  const [logProvider, setLogProvider] = useState<string>('ALL');
  const [logStatus, setLogStatus] = useState<string>('ALL');
  const [selectedLog, setSelectedLog] = useState<IntegrationSyncLog | null>(null);

  // ── Config Edit Dialog State ──────────────────────────
  const [editingConfig, setEditingConfig] = useState<IntegrationConfig | null>(null);
  const [cfgMode, setCfgMode] = useState<IntegrationMode>('MOCK');
  const [cfgBaseUrl, setCfgBaseUrl] = useState('');
  const [cfgOrganizationId, setCfgOrganizationId] = useState('');
  const [cfgClientId, setCfgClientId] = useState('');
  const [cfgClientSecret, setCfgClientSecret] = useState('');
  const [cfgUserKey, setCfgUserKey] = useState('');
  const [cfgUsername, setCfgUsername] = useState('');
  const [cfgPassword, setCfgPassword] = useState('');
  const [cfgKdAplikasi, setCfgKdAplikasi] = useState('095');
  const [cfgFaskesCode, setCfgFaskesCode] = useState('');
  const [cfgFaskesName, setCfgFaskesName] = useState('');
  const [cfgIsEnabled, setCfgIsEnabled] = useState(true);
  const [cfgAutoSync, setCfgAutoSync] = useState(true);

  // ── Poli Dialog & Delete State ────────────────────────
  const [poliDialogOpen, setPoliDialogOpen] = useState(false);
  const [editingPoli, setEditingPoli] = useState<Poli | null>(null);
  const [poliCode, setPoliCode] = useState('');
  const [poliName, setPoliName] = useState('');
  const [poliBpjsCode, setPoliBpjsCode] = useState('');
  const [poliSatusehatId, setPoliSatusehatId] = useState('');
  const [poliActive, setPoliActive] = useState(true);
  const [poliToDelete, setPoliToDelete] = useState<Poli | null>(null);

  // ── Simulator State ───────────────────────────────────
  const [simNik, setSimNik] = useState('3271000000000001');
  const [simBpjsNo, setSimBpjsNo] = useState('0001234567891');
  const [pesertaResult, setPesertaResult] = useState<BpjsPesertaInfo | null>(null);

  const [jknPoliId, setJknPoliId] = useState('');
  const [jknDate, setJknDate] = useState(() => getLocalDateKey());
  const [jknNik, setJknNik] = useState('3271000000000001');
  const [jknBpjsNo, setJknBpjsNo] = useState('0001234567891');
  const [jknComplaint, setJknComplaint] = useState('Demam, batuk, dan pilek sejak 2 hari lalu');
  const [jknResult, setJknResult] = useState<{
    appointment: Appointment;
    bookingCode: string;
    queueNumber: number;
  } | null>(null);
  const [cancelCode, setCancelCode] = useState('');
  const [cancelReason, setCancelReason] = useState('Pasien berhalangan hadir');

  // ── Queries ───────────────────────────────────────────
  const summaryQuery = useQuery({
    queryKey: ['integrations-summary'],
    queryFn: () => integrationsApi.getSummary(),
  });

  const logsQuery = useQuery({
    queryKey: ['integrations-logs', logPage, logSearch, logProvider, logStatus],
    queryFn: () =>
      integrationsApi.getLogs({
        page: logPage,
        limit: 12,
        search: logSearch || undefined,
        provider: logProvider !== 'ALL' ? (logProvider as IntegrationProvider) : undefined,
        status: logStatus !== 'ALL' ? (logStatus as SyncStatus) : undefined,
      }),
  });

  const polisQuery = useQuery({
    queryKey: ['integrations-polis'],
    queryFn: () => integrationsApi.getPolis(),
  });

  const antreanStatusQuery = useQuery({
    queryKey: ['integrations-antrean-status', jknPoliId, jknDate],
    queryFn: () =>
      integrationsApi.getStatusAntrean({
        poliId: jknPoliId || undefined,
        date: jknDate,
      }),
    enabled: activeTab === 'simulator',
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    queryClient.invalidateQueries({ queryKey: ['integrations-logs'] });
    queryClient.invalidateQueries({ queryKey: ['integrations-polis'] });
    queryClient.invalidateQueries({ queryKey: ['integrations-antrean-status'] });
    queryClient.invalidateQueries({ queryKey: ['sidebar-badge-failed-sync'] });
  };

  // ── Mutations ─────────────────────────────────────────
  const quickToggleMutation = useMutation({
    mutationFn: ({
      provider,
      payload,
    }: {
      provider: IntegrationProvider;
      payload: { isEnabled?: boolean; autoSync?: boolean };
    }) => integrationsApi.updateConfig(provider, payload),
    onSuccess: () => {
      toast.success('Pengaturan integrasi diperbarui');
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateConfigMutation = useMutation({
    mutationFn: ({
      provider,
      payload,
    }: {
      provider: IntegrationProvider;
      payload: Parameters<typeof integrationsApi.updateConfig>[1];
    }) => integrationsApi.updateConfig(provider, payload),
    onSuccess: (_, vars) => {
      toast.success(`Konfigurasi ${vars.provider} berhasil disimpan`);
      setEditingConfig(null);
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const testConnMutation = useMutation({
    mutationFn: (provider: IntegrationProvider) =>
      integrationsApi.testConnection(provider),
    onSuccess: (res, provider) => {
      toast.success(`Koneksi ${provider} berhasil (${res.mode})`);
      refreshAll();
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
      refreshAll();
    },
  });

  const retryLogMutation = useMutation({
    mutationFn: (logId: string) => integrationsApi.retryLog(logId),
    onSuccess: () => {
      toast.success('Sinkronisasi ulang berhasil dijalankan');
      setSelectedLog(null);
      refreshAll();
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
      refreshAll();
    },
  });

  const savePoliMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: poliCode,
        name: poliName,
        bpjsPoliCode: poliBpjsCode || null,
        satusehatLocationId: poliSatusehatId || null,
        isActive: poliActive,
      };
      if (editingPoli) {
        return integrationsApi.updatePoli(editingPoli.id, payload);
      }
      return integrationsApi.createPoli(payload);
    },
    onSuccess: () => {
      toast.success(editingPoli ? 'Data poli diperbarui' : 'Poli baru ditambahkan');
      setPoliDialogOpen(false);
      setEditingPoli(null);
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deletePoliMutation = useMutation({
    mutationFn: (id: string) => integrationsApi.deletePoli(id),
    onSuccess: () => {
      toast.success('Poli berhasil dihapus');
      setPoliToDelete(null);
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const checkPesertaMutation = useMutation({
    mutationFn: () =>
      integrationsApi.checkPeserta({
        nik: simNik.trim() || undefined,
        bpjsNo: simBpjsNo.trim() || undefined,
      }),
    onSuccess: (data) => {
      setPesertaResult(data);
      toast.success(`Status peserta: ${data.ketAktif}`);
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const ambilAntreanMutation = useMutation({
    mutationFn: () =>
      integrationsApi.ambilAntrean({
        poliId: jknPoliId || polisQuery.data?.[0]?.id,
        date: jknDate,
        nik: jknNik.trim() || undefined,
        bpjsNo: jknBpjsNo.trim() || undefined,
        complaint: jknComplaint.trim(),
      }),
    onSuccess: (res) => {
      setJknResult(res);
      setCancelCode(res.bookingCode);
      toast.success(`Booking Mobile JKN berhasil! Kode: ${res.bookingCode}`);
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const batalAntreanMutation = useMutation({
    mutationFn: () =>
      integrationsApi.batalAntrean({
        bookingCode: cancelCode.trim(),
        reason: cancelReason.trim(),
      }),
    onSuccess: () => {
      toast.success(`Booking ${cancelCode} berhasil dibatalkan`);
      setJknResult(null);
      setCancelCode('');
      refreshAll();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  // ── Handlers ──────────────────────────────────────────
  const openEditConfig = (cfg: IntegrationConfig) => {
    const meta = (cfg.metadata || {}) as Record<string, string>;
    setEditingConfig(cfg);
    setCfgMode(cfg.mode);
    setCfgBaseUrl(cfg.baseUrl || '');
    setCfgOrganizationId(cfg.organizationId || '');
    setCfgClientId(cfg.clientId || '');
    setCfgClientSecret('');
    setCfgUserKey(cfg.userKey || '');
    setCfgUsername(cfg.username || '');
    setCfgPassword('');
    setCfgKdAplikasi(cfg.kdAplikasi || '095');
    setCfgFaskesCode(meta.faskesCode || '');
    setCfgFaskesName(meta.faskesName || '');
    setCfgIsEnabled(cfg.isEnabled);
    setCfgAutoSync(cfg.autoSync);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConfig) return;

    const payload: Parameters<typeof integrationsApi.updateConfig>[1] = {
      mode: cfgMode,
      isEnabled: cfgIsEnabled,
      autoSync: cfgAutoSync,
      baseUrl: cfgBaseUrl.trim() || null,
      organizationId: cfgOrganizationId.trim() || null,
      clientId: cfgClientId.trim() || null,
      userKey: cfgUserKey.trim() || null,
      username: cfgUsername.trim() || null,
      kdAplikasi: cfgKdAplikasi.trim() || null,
      ...(cfgClientSecret.trim() ? { clientSecret: cfgClientSecret.trim() } : {}),
      ...(cfgPassword.trim() ? { password: cfgPassword.trim() } : {}),
      ...(editingConfig.provider === 'BPJS_PCARE'
        ? {
            metadata: {
              faskesCode: cfgFaskesCode.trim() || '0112B001',
              faskesName: cfgFaskesName.trim() || 'Klinik Pratama Sehat Sentosa',
            },
          }
        : {}),
    };

    updateConfigMutation.mutate({ provider: editingConfig.provider, payload });
  };

  const openPoliForm = (poli?: Poli) => {
    if (poli) {
      setEditingPoli(poli);
      setPoliCode(poli.code);
      setPoliName(poli.name);
      setPoliBpjsCode(poli.bpjsPoliCode || '');
      setPoliSatusehatId(poli.satusehatLocationId || '');
      setPoliActive(poli.isActive);
    } else {
      setEditingPoli(null);
      setPoliCode('');
      setPoliName('');
      setPoliBpjsCode('');
      setPoliSatusehatId('');
      setPoliActive(true);
    }
    setPoliDialogOpen(true);
  };

  const copyJson = (value: unknown, label: string) => {
    navigator.clipboard.writeText(JSON.stringify(value ?? {}, null, 2));
    toast.success(`${label} disalin ke clipboard`);
  };

  const summary = summaryQuery.data;
  const configs = summary?.configs ?? [];
  const stats = summary?.syncStats;
  const readiness = summary?.readiness;
  const polis = polisQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pusat Integrasi BPJS & SATUSEHAT"
        description="Kelola koneksi Kemenkes SATUSEHAT (HL7 FHIR R4) dan BPJS Kesehatan Klinik Pratama (PCare & Antrean FKTP v2)."
        actions={
          <Button variant="outline" onClick={refreshAll}>
            <RefreshCw className="h-4 w-4" />
            Muat Ulang
          </Button>
        }
      />

      {!isSuperAdmin && (
        <ReadOnlyBanner
          title="Mode Operasional Admin"
          message="Anda dapat memantau log, menjalankan Retry sinkronisasi, dan memakai Simulator BPJS/Antrean. Konfigurasi kredensial API, tes koneksi, dan Master Poli dikelola oleh Super Admin."
        />
      )}

      {/* Info Banner Simulator vs Live */}
      <Alert variant="info">
        <Network className="h-4 w-4 text-cyan-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-semibold">Arsitektur Klinik Pratama (FKTP) — Siap Simulasi & Produksi</p>
          <p className="text-xs sm:text-sm text-cyan-900">
            Saat ini sistem mendukung mode <strong>Simulator (MOCK)</strong> untuk uji coba penuh alur klinis tanpa kredensial pemerintah, maupun mode <strong>Sandbox / Produksi</strong> menggunakan kredensial resmi Organization ID, Client Secret, Cons ID & User Key PCare.
          </p>
        </div>
      </Alert>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Log Sinkron Hari Ini</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.todaySuccessLogs : '-'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="text-rose-600 font-semibold">{stats?.todayFailedLogs ?? 0}</span> gagal hari ini · Total {stats?.totalLogs ?? 0} log
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pasien Punya IHS & BPJS</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {readiness ? `${readiness.patientsWithIhs}/${readiness.patientsTotal}` : '-'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {readiness?.patientsWithBpjs ?? 0} pasien terdaftar kartu BPJS
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Nakes IHS & Poli Aktif</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {readiness ? `${readiness.doctorsWithIhs}/${readiness.doctorsTotal}` : '-'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {readiness?.polisCount ?? 0} poli dipetakan · {readiness?.doctorsWithPoli ?? 0} dokter punya poli
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Stethoscope className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Master Obat KFA</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {readiness ? `${readiness.medicinesWithKfa}/${readiness.medicinesTotal}` : '-'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {readiness?.appointmentsSyncedEncounter ?? 0} Encounter · {readiness?.appointmentsSyncedPcare ?? 0} PCare
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Pill className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">
            <Settings2 className="h-4 w-4" />
            Ringkasan & Konfigurasi
          </TabsTrigger>
          <TabsTrigger value="logs">
            <Eye className="h-4 w-4" />
            Monitor Log & Retry
            {(stats?.failedLogs ?? 0) > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[10px]">
                {stats?.failedLogs}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="polis">
            <Building2 className="h-4 w-4" />
            Poli & Mapping Lokasi ({polis.length})
          </TabsTrigger>
          <TabsTrigger value="simulator">
            <Smartphone className="h-4 w-4" />
            Simulator BPJS & Mobile JKN
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: OVERVIEW & CONFIGS */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {summaryQuery.isLoading ? (
              <>
                <Skeleton className="h-64 rounded-2xl" />
                <Skeleton className="h-64 rounded-2xl" />
              </>
            ) : (
              configs.map((cfg) => {
                const info = PROVIDER_META[cfg.provider];
                const modeInfo = MODE_LABELS[cfg.mode];
                const meta = (cfg.metadata || {}) as Record<string, string>;

                return (
                  <Card key={cfg.id} className="overflow-hidden">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/50 pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <CardTitle className="text-base">{info.title}</CardTitle>
                            <Badge variant={modeInfo.variant}>{modeInfo.label}</Badge>
                          </div>
                          <CardDescription className="mt-1">{info.subtitle}</CardDescription>
                        </div>
                        <Badge variant={cfg.isEnabled ? 'success' : 'secondary'}>
                          {cfg.isEnabled ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="pt-5 space-y-4">
                      <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                          <p className="text-[11px] font-medium text-slate-400 uppercase">
                            {cfg.provider === 'SATUSEHAT' ? 'Organization ID' : 'Kode Faskes & Aplikasi'}
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 truncate">
                            {cfg.provider === 'SATUSEHAT'
                              ? cfg.organizationId || 'Belum diisi'
                              : `${meta.faskesCode || '0112B001'} (${cfg.kdAplikasi || '095'})`}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                          <p className="text-[11px] font-medium text-slate-400 uppercase">
                            {cfg.provider === 'SATUSEHAT' ? 'Client ID & Secret' : 'Cons ID & Secret'}
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 truncate">
                            {cfg.clientId || '(Mode Simulator)'}{' '}
                            {cfg.hasClientSecret && '· Secret OK'}
                          </p>
                        </div>
                      </div>

                      <div className="text-xs text-slate-500">
                        <span className="font-medium text-slate-700">Endpoint:</span>{' '}
                        <span className="font-mono break-all">{cfg.baseUrl || '-'}</span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 p-3">
                        <div className="flex items-center gap-6">
                          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                            <Switch
                              checked={cfg.isEnabled}
                              disabled={!isSuperAdmin || quickToggleMutation.isPending}
                              onCheckedChange={(checked) =>
                                quickToggleMutation.mutate({
                                  provider: cfg.provider,
                                  payload: { isEnabled: checked },
                                })
                              }
                            />
                            Integrasi Aktif
                          </label>
                          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                            <Switch
                              checked={cfg.autoSync}
                              disabled={!isSuperAdmin || quickToggleMutation.isPending}
                              onCheckedChange={(checked) =>
                                quickToggleMutation.mutate({
                                  provider: cfg.provider,
                                  payload: { autoSync: checked },
                                })
                              }
                            />
                            Auto-Sync Klinis
                          </label>
                        </div>

                        {isSuperAdmin && (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={testConnMutation.isPending}
                              onClick={() => testConnMutation.mutate(cfg.provider)}
                            >
                              <Wifi className="h-3.5 w-3.5" />
                              Tes Koneksi
                            </Button>
                            <Button size="sm" onClick={() => openEditConfig(cfg)}>
                              <Edit3 className="h-3.5 w-3.5" />
                              Konfigurasi
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {/* Kesiapan Master Data */}
          {readiness && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-cyan-600" />
                  Kesiapan Data Standar Nasional (NIK, IHS, BPJS & KFA)
                </CardTitle>
                <CardDescription>
                  Persentase data klinik yang sudah siap dikirim otomatis ke SATUSEHAT & PCare BPJS tanpa gagal validasi.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                <ReadinessBar
                  label="Pasien Punya NIK 16 Digit"
                  current={readiness.patientsWithNik}
                  total={readiness.patientsTotal}
                />
                <ReadinessBar
                  label="Pasien Terhubung IHS SATUSEHAT"
                  current={readiness.patientsWithIhs}
                  total={readiness.patientsTotal}
                />
                <ReadinessBar
                  label="Dokter Punya IHS & Lokasi Poli"
                  current={readiness.doctorsWithIhs}
                  total={readiness.doctorsTotal}
                />
                <ReadinessBar
                  label="Obat Aktif Terpetakan KFA"
                  current={readiness.medicinesWithKfa}
                  total={readiness.medicinesTotal}
                />
                <ReadinessBar
                  label="Kunjungan Tersinkron Encounter"
                  current={readiness.appointmentsSyncedEncounter}
                  total={readiness.appointmentsTotal}
                />
                <ReadinessBar
                  label="Kunjungan BPJS Tersinkron PCare"
                  current={readiness.appointmentsSyncedPcare}
                  total={readiness.appointmentsBpjs}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: MONITOR LOGS */}
        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={logSearch}
                    onChange={(e) => {
                      setLogSearch(e.target.value);
                      setLogPage(1);
                    }}
                    placeholder="Cari resource, ID entitas, ID eksternal, atau error..."
                    className="pl-9"
                  />
                </div>
                <Select
                  value={logProvider}
                  onValueChange={(v) => {
                    setLogProvider(v);
                    setLogPage(1);
                  }}
                >
                  <SelectTrigger className="w-full sm:w-44">
                    <SelectValue placeholder="Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Provider</SelectItem>
                    <SelectItem value="SATUSEHAT">SATUSEHAT</SelectItem>
                    <SelectItem value="BPJS_PCARE">BPJS PCare</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={logStatus}
                  onValueChange={(v) => {
                    setLogStatus(v);
                    setLogPage(1);
                  }}
                >
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Status</SelectItem>
                    <SelectItem value="SUCCESS">Sukses</SelectItem>
                    <SelectItem value="FAILED">Gagal</SelectItem>
                    <SelectItem value="PENDING">Menunggu</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {logsQuery.isLoading ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !logsQuery.data?.data?.length ? (
                <EmptyState
                  icon={Activity}
                  title="Belum ada log sinkronisasi"
                  description="Setiap kali Anda menguji koneksi, mengecek kepesertaan BPJS, membuat kunjungan, atau mengirim rekam medis, log JSON FHIR/PCare akan tercatat di sini."
                />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Waktu</TableHead>
                        <TableHead>Provider</TableHead>
                        <TableHead>Resource & Aksi</TableHead>
                        <TableHead>ID Eksternal</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logsQuery.data.data.map((log) => {
                        const statusBadge = SYNC_STATUS_BADGE[log.status];
                        return (
                          <TableRow key={log.id}>
                            <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                              {formatDateTime(log.createdAt)}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-1">
                                <Badge variant={log.provider === 'SATUSEHAT' ? 'default' : 'indigo'}>
                                  {log.provider === 'SATUSEHAT' ? 'SATUSEHAT' : 'BPJS PCare'}
                                </Badge>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {log.mode}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <p className="font-medium text-sm text-slate-900">
                                {log.resourceType}
                              </p>
                              <p className="text-xs text-slate-500">
                                {log.action} · {log.entityType}
                              </p>
                              {log.errorMessage && (
                                <p className="mt-1 text-xs text-rose-600 line-clamp-1">
                                  {log.errorMessage}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-slate-700">
                              {log.externalId || '-'}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                                {log.httpStatus && (
                                  <span className="text-[11px] font-mono text-slate-400">
                                    {log.httpStatus}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setSelectedLog(log)}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Payload
                                </Button>
                                {log.status === 'FAILED' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={retryLogMutation.isPending}
                                    onClick={() => retryLogMutation.mutate(log.id)}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Retry
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  {logsQuery.data.pagination && (
                    <DataTablePagination
                      pagination={logsQuery.data.pagination}
                      onPageChange={setLogPage}
                    />
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: POLI & LOCATION MAPPING */}
        <TabsContent value="polis" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              Pemetaan poli klinik internal ke <strong>Kode Poli BPJS PCare</strong> dan <strong>Location ID SATUSEHAT</strong>.
            </p>
            {isSuperAdmin && (
              <Button onClick={() => openPoliForm()}>
                <Plus className="h-4 w-4" />
                Tambah Poli
              </Button>
            )}
          </div>

          <Card>
            <CardContent className="p-0">
              {polisQuery.isLoading ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !polis.length ? (
                <EmptyState
                  icon={Hospital}
                  title="Belum ada poli terdaftar"
                  description="Tambahkan poli Klinik Pratama seperti Poli Umum (001) dan Poli Anak (003) untuk mapping BPJS & SATUSEHAT."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kode Klinik</TableHead>
                      <TableHead>Nama Poli</TableHead>
                      <TableHead>Kode Poli BPJS</TableHead>
                      <TableHead>Location ID SATUSEHAT</TableHead>
                      <TableHead>Relasi Data</TableHead>
                      <TableHead>Status</TableHead>
                      {isSuperAdmin && <TableHead className="text-right">Aksi</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {polis.map((poli) => (
                      <TableRow key={poli.id}>
                        <TableCell className="font-mono text-xs font-semibold text-slate-900">
                          {poli.code}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900">
                          {poli.name}
                        </TableCell>
                        <TableCell>
                          {poli.bpjsPoliCode ? (
                            <Badge variant="indigo">{poli.bpjsPoliCode}</Badge>
                          ) : (
                            <span className="text-xs text-slate-400">Belum diisi</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-slate-600">
                          {poli.satusehatLocationId || '-'}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {poli._count?.doctors ?? 0} dokter · {poli._count?.appointments ?? 0} kunjungan
                        </TableCell>
                        <TableCell>
                          <Badge variant={poli.isActive ? 'success' : 'secondary'}>
                            {poli.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </TableCell>
                        {isSuperAdmin && (
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openPoliForm(poli)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                                onClick={() => setPoliToDelete(poli)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: SIMULATOR BPJS & MOBILE JKN */}
        <TabsContent value="simulator" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Simulator Cek Kepesertaan BPJS */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <HeartPulse className="h-5 w-5 text-emerald-600" />
                  Simulator Cek Kepesertaan BPJS (PCare)
                </CardTitle>
                <CardDescription>
                  Uji validasi peserta aktif/nonaktif dengan NIK atau Nomor Kartu JKN. Nomor berakhiran <code className="font-mono font-semibold">00</code> disimulasikan nonaktif/tunggakan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSimNik('3271000000000001');
                      setSimBpjsNo('0001234567891');
                    }}
                  >
                    Preset Peserta Aktif
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSimNik('3271000000000500');
                      setSimBpjsNo('0001234567500');
                    }}
                  >
                    Preset Tunggakan (Nonaktif)
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>NIK (16 Digit)</Label>
                    <Input
                      value={simNik}
                      onChange={(e) => setSimNik(e.target.value)}
                      placeholder="3271..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nomor Kartu BPJS (13 Digit)</Label>
                    <Input
                      value={simBpjsNo}
                      onChange={(e) => setSimBpjsNo(e.target.value)}
                      placeholder="0001..."
                    />
                  </div>
                </div>

                <Button
                  className="w-full"
                  disabled={checkPesertaMutation.isPending}
                  onClick={() => checkPesertaMutation.mutate()}
                >
                  <Search className="h-4 w-4" />
                  {checkPesertaMutation.isPending
                    ? 'Memeriksa ke PCare BPJS...'
                    : 'Cek Status Kepesertaan Sekarang'}
                </Button>

                {pesertaResult && (
                  <div
                    className={`rounded-xl border p-4 space-y-2 ${
                      pesertaResult.aktif
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-rose-200 bg-rose-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">{pesertaResult.nama}</p>
                      <Badge variant={pesertaResult.aktif ? 'success' : 'destructive'}>
                        {pesertaResult.aktif ? (
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                        ) : (
                          <XCircle className="h-3 w-3 mr-1" />
                        )}
                        {pesertaResult.ketAktif}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
                      <div>
                        <span className="text-slate-500">No. Kartu:</span>{' '}
                        <span className="font-mono font-medium">{pesertaResult.noKartu}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">NIK:</span>{' '}
                        <span className="font-mono font-medium">{pesertaResult.nik}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Kelas Rawat:</span>{' '}
                        <span className="font-medium">{pesertaResult.jnsKelas?.nama || '-'}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Jenis Peserta:</span>{' '}
                        <span className="font-medium">{pesertaResult.jnsPeserta?.nama || '-'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500">Faskes Tingkat I:</span>{' '}
                        <span className="font-medium">
                          {pesertaResult.kdProviderPst?.nmProvider || '-'} ({pesertaResult.kdProviderPst?.kdProvider || '-'})
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Simulator Antrean Mobile JKN */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CalendarPlus className="h-5 w-5 text-cyan-600" />
                  Simulator Booking Antrean Mobile JKN (FKTP)
                </CardTitle>
                <CardDescription>
                  Simulasikan pasien mengambil nomor antrean dari aplikasi Mobile JKN. Antrean otomatis muncul di menu Antrean &amp; Janji Temu dengan label <code className="font-mono font-semibold">MOBILE_JKN</code>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {antreanStatusQuery.data && (
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-[11px] text-slate-500">Total</p>
                      <p className="text-lg font-bold text-slate-900">
                        {antreanStatusQuery.data.totalAntrean}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Sisa</p>
                      <p className="text-lg font-bold text-amber-600">
                        {antreanStatusQuery.data.sisaAntrean}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Dipanggil</p>
                      <p className="text-lg font-bold text-cyan-700">
                        {antreanStatusQuery.data.antreanDipanggil || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Kuota JKN</p>
                      <p className="text-lg font-bold text-emerald-600">
                        {antreanStatusQuery.data.kuotaJkn}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Poli Tujuan</Label>
                    <Select
                      value={jknPoliId || polis[0]?.id || ''}
                      onValueChange={setJknPoliId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih Poli" />
                      </SelectTrigger>
                      <SelectContent>
                        {polis.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} ({p.bpjsPoliCode || p.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tanggal Periksa</Label>
                    <Input
                      type="date"
                      value={jknDate}
                      onChange={(e) => setJknDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>NIK Peserta</Label>
                    <Input
                      value={jknNik}
                      onChange={(e) => setJknNik(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>No. Kartu BPJS</Label>
                    <Input
                      value={jknBpjsNo}
                      onChange={(e) => setJknBpjsNo(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Keluhan Pasien</Label>
                  <Input
                    value={jknComplaint}
                    onChange={(e) => setJknComplaint(e.target.value)}
                    placeholder="Keluhan utama saat mendaftar..."
                  />
                </div>

                <Button
                  className="w-full"
                  disabled={ambilAntreanMutation.isPending}
                  onClick={() => ambilAntreanMutation.mutate()}
                >
                  <Smartphone className="h-4 w-4" />
                  {ambilAntreanMutation.isPending
                    ? 'Memproses Booking Mobile JKN...'
                    : 'Ambil Antrean Mobile JKN'}
                </Button>

                {jknResult && (
                  <Alert variant="success">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-sm">Booking Antrean Berhasil</p>
                      <p>
                        Kode Booking: <strong className="font-mono">{jknResult.bookingCode}</strong> · Nomor Antrean: <strong>#{jknResult.queueNumber}</strong>
                      </p>
                      <p>
                        Dokter: {jknResult.appointment.doctor?.user?.name || '-'} · Poli: {jknResult.appointment.poli?.name || '-'}
                      </p>
                    </div>
                  </Alert>
                )}

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <Label className="text-xs text-slate-600">Batalkan Booking Mobile JKN</Label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={cancelCode}
                      onChange={(e) => setCancelCode(e.target.value)}
                      placeholder="Masukkan Kode Booking (mis. JKN-...)"
                      className="flex-1"
                    />
                    <Input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Alasan batal"
                      className="sm:w-44"
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={!cancelCode.trim() || batalAntreanMutation.isPending}
                      onClick={() => batalAntreanMutation.mutate()}
                    >
                      Batalkan
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* DIALOG EDIT KONFIGURASI PROVIDER */}
      <Dialog open={Boolean(editingConfig)} onOpenChange={(o) => !o && setEditingConfig(null)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Konfigurasi {editingConfig ? PROVIDER_META[editingConfig.provider].title : ''}
            </DialogTitle>
            <DialogDescription>
              Pilih mode simulator untuk uji coba lokal, atau isi kredensial resmi Kementerian Kesehatan / BPJS Kesehatan untuk mode Sandbox & Produksi.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mode Operasi</Label>
              <Select value={cfgMode} onValueChange={(v) => setCfgMode(v as IntegrationMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MOCK">MOCK — Simulator Klinik Lokal</SelectItem>
                  <SelectItem value="SANDBOX">SANDBOX — Server Staging Resmi</SelectItem>
                  <SelectItem value="PRODUCTION">PRODUCTION — Server Live Nasional</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {cfgMode !== 'MOCK' && (
              <Alert variant="warning">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <p className="text-xs">
                  Pastikan seluruh kredensial diisi dengan benar sebelum melakukan sinkronisasi pada mode Sandbox/Produksi.
                </p>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label>Base URL API</Label>
              <Input
                value={cfgBaseUrl}
                onChange={(e) => setCfgBaseUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            {editingConfig?.provider === 'SATUSEHAT' ? (
              <>
                <div className="space-y-1.5">
                  <Label>Organization ID (SATUSEHAT)</Label>
                  <Input
                    value={cfgOrganizationId}
                    onChange={(e) => setCfgOrganizationId(e.target.value)}
                    placeholder="Contoh: 100028192"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Client ID</Label>
                    <Input
                      value={cfgClientId}
                      onChange={(e) => setCfgClientId(e.target.value)}
                      placeholder="Client ID SATUSEHAT"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Client Secret {editingConfig.hasClientSecret ? '(Kosongkan jika tetap)' : ''}
                    </Label>
                    <Input
                      type="password"
                      value={cfgClientSecret}
                      onChange={(e) => setCfgClientSecret(e.target.value)}
                      placeholder={editingConfig.clientSecretMasked || 'Masukkan secret baru'}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Kode Faskes (PPK BPJS)</Label>
                    <Input
                      value={cfgFaskesCode}
                      onChange={(e) => setCfgFaskesCode(e.target.value)}
                      placeholder="Contoh: 0112B001"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nama Faskes</Label>
                    <Input
                      value={cfgFaskesName}
                      onChange={(e) => setCfgFaskesName(e.target.value)}
                      placeholder="Klinik Pratama ..."
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Cons ID (X-cons-id)</Label>
                    <Input
                      value={cfgClientId}
                      onChange={(e) => setCfgClientId(e.target.value)}
                      placeholder="Cons ID BPJS"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Secret Key {editingConfig?.hasClientSecret ? '(Kosongkan jika tetap)' : ''}
                    </Label>
                    <Input
                      type="password"
                      value={cfgClientSecret}
                      onChange={(e) => setCfgClientSecret(e.target.value)}
                      placeholder={editingConfig?.clientSecretMasked || 'Secret Key'}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>User Key (PCare / Antrean)</Label>
                    <Input
                      value={cfgUserKey}
                      onChange={(e) => setCfgUserKey(e.target.value)}
                      placeholder="user_key BPJS"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Kode Aplikasi (kdAplikasi)</Label>
                    <Input
                      value={cfgKdAplikasi}
                      onChange={(e) => setCfgKdAplikasi(e.target.value)}
                      placeholder="095"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Username PCare</Label>
                    <Input
                      value={cfgUsername}
                      onChange={(e) => setCfgUsername(e.target.value)}
                      placeholder="Username PCare"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Password PCare {editingConfig?.hasPassword ? '(Kosongkan jika tetap)' : ''}
                    </Label>
                    <Input
                      type="password"
                      value={cfgPassword}
                      onChange={(e) => setCfgPassword(e.target.value)}
                      placeholder={editingConfig?.passwordMasked || 'Password PCare'}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center gap-6 rounded-xl border border-slate-100 p-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <Switch checked={cfgIsEnabled} onCheckedChange={setCfgIsEnabled} />
                Aktifkan Integrasi
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <Switch checked={cfgAutoSync} onCheckedChange={setCfgAutoSync} />
                Auto-Sync Saat Transaksi
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingConfig(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={updateConfigMutation.isPending}>
                {updateConfigMutation.isPending ? 'Menyimpan...' : 'Simpan Konfigurasi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG TAMBAH / EDIT POLI */}
      <Dialog open={poliDialogOpen} onOpenChange={setPoliDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPoli ? 'Ubah Data Poli' : 'Tambah Poli Klinik'}</DialogTitle>
            <DialogDescription>
              Hubungkan unit poli klinik dengan kode Poli PCare BPJS (misal 001 = Poli Umum) dan ID Lokasi SATUSEHAT.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePoliMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Kode Poli Klinik *</Label>
                <Input
                  required
                  value={poliCode}
                  onChange={(e) => setPoliCode(e.target.value.toUpperCase())}
                  placeholder="POLI-UMUM"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kode Poli BPJS PCare</Label>
                <Input
                  value={poliBpjsCode}
                  onChange={(e) => setPoliBpjsCode(e.target.value)}
                  placeholder="001"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Nama Poli *</Label>
              <Input
                required
                value={poliName}
                onChange={(e) => setPoliName(e.target.value)}
                placeholder="Poli Umum"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Location ID SATUSEHAT (Opsional)</Label>
              <Input
                value={poliSatusehatId}
                onChange={(e) => setPoliSatusehatId(e.target.value)}
                placeholder="loc-sim-poli-umum"
              />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Switch checked={poliActive} onCheckedChange={setPoliActive} />
              Poli Aktif Menerima Antrean
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPoliDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={savePoliMutation.isPending}>
                {savePoliMutation.isPending ? 'Menyimpan...' : 'Simpan Poli'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CONFIRM DELETE POLI */}
      <ConfirmDialog
        open={Boolean(poliToDelete)}
        onOpenChange={(o) => !o && setPoliToDelete(null)}
        title="Hapus Poli Klinik?"
        description={`Poli "${poliToDelete?.name}" akan dihapus permanen. Pastikan tidak ada dokter atau kunjungan yang masih terkait.`}
        confirmLabel="Hapus Poli"
        variant="destructive"
        loading={deletePoliMutation.isPending}
        onConfirm={() => {
          if (poliToDelete) deletePoliMutation.mutate(poliToDelete.id);
        }}
      />

      {/* SHEET INSPEKSI PAYLOAD JSON LOG */}
      <Sheet open={Boolean(selectedLog)} onOpenChange={(o) => !o && setSelectedLog(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Inspeksi Payload Integrasi</SheetTitle>
            <SheetDescription>
              {selectedLog
                ? `${selectedLog.provider} · ${selectedLog.resourceType} · ${selectedLog.action}`
                : ''}
            </SheetDescription>
          </SheetHeader>
          {selectedLog && (
            <SheetBody className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={SYNC_STATUS_BADGE[selectedLog.status].variant}>
                  {SYNC_STATUS_BADGE[selectedLog.status].label}
                </Badge>
                <Badge variant="outline">{selectedLog.mode}</Badge>
                {selectedLog.httpStatus && (
                  <Badge variant="secondary">HTTP {selectedLog.httpStatus}</Badge>
                )}
                {selectedLog.externalId && (
                  <Badge variant="indigo" className="font-mono">
                    ID: {selectedLog.externalId}
                  </Badge>
                )}
              </div>

              {selectedLog.errorMessage && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm">Pesan Kegagalan</p>
                    <p className="text-xs">{selectedLog.errorMessage}</p>
                  </div>
                </Alert>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase text-slate-500">Request Payload JSON</Label>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copyJson(selectedLog.requestPayload, 'Request JSON')}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin
                  </Button>
                </div>
                <pre className="rounded-xl bg-slate-900 p-3.5 text-xs text-slate-100 overflow-x-auto max-h-60 font-mono">
                  {JSON.stringify(selectedLog.requestPayload ?? {}, null, 2)}
                </pre>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase text-slate-500">Response Payload JSON</Label>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copyJson(selectedLog.responsePayload, 'Response JSON')}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin
                  </Button>
                </div>
                <pre className="rounded-xl bg-slate-900 p-3.5 text-xs text-emerald-200 overflow-x-auto max-h-60 font-mono">
                  {JSON.stringify(selectedLog.responsePayload ?? {}, null, 2)}
                </pre>
              </div>

              {selectedLog.status === 'FAILED' && (
                <Button
                  className="w-full"
                  disabled={retryLogMutation.isPending}
                  onClick={() => retryLogMutation.mutate(selectedLog.id)}
                >
                  <RotateCcw className="h-4 w-4" />
                  {retryLogMutation.isPending
                    ? 'Menjalankan Retry...'
                    : 'Jalankan Retry Sinkronisasi'}
                </Button>
              )}
            </SheetBody>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
