import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Megaphone,
  Plus,
  Receipt,
  RefreshCw,
  Stethoscope,
  Tv,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { doctorsApi } from '@/api/doctors.api';
import { integrationsApi } from '@/api/integrations.api';
import { patientsApi } from '@/api/patients.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  DAY_LABELS_ID,
  DAYS_ORDER,
  formatDateTime,
  formatRupiah,
  getDayKeyFromDate,
  getLocalDateKey,
} from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import type { Appointment, AppointmentStatus } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  AppointmentStatusBadge,
  PaymentStatusBadge,
} from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function AppointmentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'ADMIN_KLINIK';

  const canBook = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(role);
  const canCallOrCancel = ['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT'].includes(role);
  const isNurse = role === 'PERAWAT';
  const isDoctor = role === 'DOKTER';
  const isKasir = role === 'KASIR';

  const [page, setPage] = useState(1);
  const [dateFilter, setDateFilter] = useState<string>(() => getLocalDateKey());
  const [doctorFilter, setDoctorFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  // Booking modal state
  const [bookPatientId, setBookPatientId] = useState('');
  const [bookDoctorId, setBookDoctorId] = useState('');
  const [bookDateTime, setBookDateTime] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 5);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${getLocalDateKey(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  });
  const [bookComplaint, setBookComplaint] = useState('');
  const [bookIsBpjs, setBookIsBpjs] = useState(false);
  const [bookBpjsNo, setBookBpjsNo] = useState('');

  const doctorsQuery = useQuery({
    queryKey: ['doctors-all'],
    queryFn: () => doctorsApi.getAll({ limit: 50 }),
  });

  const patientsQuery = useQuery({
    queryKey: ['patients-booking-list'],
    queryFn: () => patientsApi.getAll({ limit: 100 }),
    enabled: canBook && bookingOpen,
  });

  const myDoctorQuery = useQuery({
    queryKey: ['doctor-me'],
    queryFn: doctorsApi.getMe,
    enabled: isDoctor,
  });

  const effectiveDoctorId =
    doctorFilter !== 'ALL'
      ? doctorFilter
      : isDoctor && myDoctorQuery.data
        ? myDoctorQuery.data.id
        : undefined;

  const appointmentsQuery = useQuery({
    queryKey: ['appointments', page, dateFilter, effectiveDoctorId, statusFilter],
    queryFn: () =>
      appointmentsApi.getAll({
        page,
        limit: 12,
        date: dateFilter || undefined,
        doctorId: effectiveDoctorId,
        status:
          statusFilter === 'ALL'
            ? undefined
            : (statusFilter as AppointmentStatus),
      }),
    refetchInterval: autoRefresh ? 15000 : false,
  });

  const callMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, {
        status: 'DIPANGGIL',
        callTarget: isNurse ? 'TRIAGE' : 'POLI',
      }),
    onSuccess: (apt) => {
      toast.success(
        `Antrean #${String(apt.queueNumber).padStart(2, '0')} (${apt.patient.user.name}) dipanggil.`
      );
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const recallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, {
        callTarget: isNurse ? 'TRIAGE' : 'POLI',
      }),
    onSuccess: (apt) => {
      toast.success(
        `Panggilan ulang #${String(apt.queueNumber).padStart(2, '0')} (${apt.patient.user.name}) dikirim ke TV.`
      );
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: appointmentsApi.cancel,
    onSuccess: () => {
      toast.success('Janji temu berhasil dibatalkan.');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setCancelTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const createMutation = useMutation({
    mutationFn: appointmentsApi.create,
    onSuccess: (apt) => {
      toast.success(
        `Antrean #${String(apt.queueNumber).padStart(2, '0')} untuk ${apt.patient.user.name} berhasil dibuat.`
      );
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
      setBookingOpen(false);
      setBookPatientId('');
      setBookDoctorId('');
      setBookComplaint('');
      setBookIsBpjs(false);
      setBookBpjsNo('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const syncEncounterMutation = useMutation({
    mutationFn: (aptId: string) => integrationsApi.syncEncounter(aptId),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(`Encounter SATUSEHAT tersinkron: ${res.externalId || 'OK'}`);
      } else {
        toast.error(res.error || 'Gagal sinkronisasi Encounter SATUSEHAT.');
      }
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const syncPendaftaranMutation = useMutation({
    mutationFn: (aptId: string) => integrationsApi.syncPendaftaran(aptId),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(`Pendaftaran PCare terkirim: ${res.externalId || 'OK'}`);
      } else {
        toast.error(res.error || 'Gagal kirim pendaftaran PCare BPJS.');
      }
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const selectedDoctor = useMemo(
    () => doctorsQuery.data?.data.find((d) => d.id === bookDoctorId),
    [doctorsQuery.data, bookDoctorId]
  );

  const scheduleValidation = useMemo(() => {
    if (!selectedDoctor || !bookDateTime) return null;
    const chosenDate = new Date(bookDateTime);
    if (Number.isNaN(chosenDate.getTime())) {
      return { ok: false, message: 'Format tanggal dan jam tidak valid.' };
    }
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (chosenDate < todayStart) {
      return {
        ok: false,
        message: 'Tanggal kunjungan tidak boleh sebelum hari ini.',
      };
    }
    const dayKey = getDayKeyFromDate(chosenDate);
    const slot = selectedDoctor.schedule?.[dayKey];
    if (!slot) {
      return {
        ok: false,
        message: `${selectedDoctor.user.name} tidak praktek pada hari ${DAY_LABELS_ID[dayKey]}.`,
      };
    }
    return {
      ok: true,
      message: `Dokter praktek pada hari ${DAY_LABELS_ID[dayKey]} pukul ${slot[0]}–${slot[1]} WIB.`,
    };
  }, [selectedDoctor, bookDateTime]);

  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookPatientId || !bookDoctorId) {
      toast.error('Pilih pasien dan dokter terlebih dahulu.');
      return;
    }
    if (scheduleValidation && !scheduleValidation.ok) {
      toast.error(scheduleValidation.message);
      return;
    }
    if (bookComplaint.trim().length < 3) {
      toast.error('Keluhan pasien minimal 3 karakter.');
      return;
    }
    if (bookIsBpjs && bookBpjsNo.trim() && !/^\d{13}$/.test(bookBpjsNo.trim())) {
      toast.error('Nomor Kartu BPJS harus tepat 13 digit angka.');
      return;
    }
    createMutation.mutate({
      patientId: bookPatientId,
      doctorId: bookDoctorId,
      poliId: selectedDoctor?.poliId || undefined,
      date: new Date(bookDateTime).toISOString(),
      complaint: bookComplaint.trim(),
      isBpjs: bookIsBpjs,
      bpjsNo: bookIsBpjs && bookBpjsNo.trim() ? bookBpjsNo.trim() : undefined,
    });
  };

  const appointments = appointmentsQuery.data?.data ?? [];
  const pagination = appointmentsQuery.data?.pagination;
  const doctors = doctorsQuery.data?.data ?? [];
  const patients = patientsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Papan Antrean &amp; Janji Temu"
        description="Pantau antrean pasien per dokter, pemanggilan pasien, dan akses cepat ke ruang konsultasi atau kasir."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
              <Switch
                checked={autoRefresh}
                onCheckedChange={setAutoRefresh}
                id="auto-refresh-queue"
              />
              <Label
                htmlFor="auto-refresh-queue"
                className="cursor-pointer font-medium text-slate-600"
              >
                Auto-refresh 15 dtk
              </Label>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => appointmentsQuery.refetch()}
              title="Muat ulang antrean"
              aria-label="Muat ulang antrean"
            >
              <RefreshCw
                className={`h-4 w-4 ${appointmentsQuery.isFetching ? 'animate-spin' : ''}`}
              />
            </Button>
            {canBook && (
              <>
                <Button
                  variant="outline"
                  onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
                >
                  <Tv className="h-4 w-4" />
                  TV Antrean
                </Button>
                <Button variant="outline" onClick={() => navigate('/quick-checkin')}>
                  Loket Cepat
                </Button>
                <Button onClick={() => setBookingOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Buat Antrean Baru
                </Button>
              </>
            )}
            {(isNurse || canBook) && (
              <Button variant="outline" onClick={() => navigate('/triage')}>
                Triage Perawat
              </Button>
            )}
            {isDoctor && (
              <Button onClick={() => navigate('/doctor-workbench')}>
                <Stethoscope className="h-4 w-4" />
                Buka Cockpit Dokter
              </Button>
            )}
          </div>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
            />
            {dateFilter ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDateFilter('');
                  setPage(1);
                }}
              >
                Semua
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDateFilter(getLocalDateKey());
                  setPage(1);
                }}
              >
                Hari Ini
              </Button>
            )}
          </div>

          <Select
            value={doctorFilter}
            onValueChange={(v) => {
              setDoctorFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Dokter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">
                {isDoctor ? 'Antrean Saya' : 'Semua Dokter'}
              </SelectItem>
              {doctors.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.user.name} ({d.specialization})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="MENUNGGU">Menunggu</SelectItem>
              <SelectItem value="DIPANGGIL">Dipanggil</SelectItem>
              <SelectItem value="SELESAI">Selesai</SelectItem>
              <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center justify-end text-xs text-slate-500 tabular-nums">
            Total ditemukan:{' '}
            <strong className="ml-1 text-slate-900">
              {pagination?.total ?? appointments.length}
            </strong>
          </div>
        </div>
      </Card>

      {/* Queue List */}
      {appointmentsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : appointmentsQuery.isError ? (
        <ErrorState
          title="Gagal memuat daftar antrean"
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => appointmentsQuery.refetch()}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Belum ada antrean"
          description={
            dateFilter
              ? 'Tidak ada antrean pada tanggal yang dipilih. Coba klik "Semua" untuk melihat seluruh jadwal.'
              : 'Belum ada data janji temu yang cocok dengan filter Anda.'
          }
          action={
            canBook && (
              <Button onClick={() => setBookingOpen(true)}>
                <Plus className="h-4 w-4" />
                Buat Antrean Baru
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {appointments.map((apt) => (
            <Card
              key={apt.id}
              className="hover:border-slate-300 transition-colors"
            >
              <CardContent className="p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  {/* Queue Badge */}
                  <div
                    className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl font-bold tabular-nums ${
                      apt.status === 'DIPANGGIL'
                        ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-600/30'
                        : apt.status === 'MENUNGGU'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : apt.status === 'SELESAI'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <span className="text-[10px] uppercase tracking-wider font-semibold opacity-80">
                      No
                    </span>
                    <span className="text-lg leading-none">
                      {String(apt.queueNumber).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">
                        {apt.patient.user.name}
                      </h3>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                        {apt.patient.medicalRecordNo}
                      </span>
                      <AppointmentStatusBadge status={apt.status} />
                      {apt.isBpjs && (
                        <Badge variant="success">BPJS JKN</Badge>
                      )}
                      {apt.source === 'MOBILE_JKN' && (
                        <Badge variant="indigo">
                          Mobile JKN{apt.bookingCode ? ` (${apt.bookingCode})` : ''}
                        </Badge>
                      )}
                      {apt.poli && (
                        <Badge variant="outline">{apt.poli.name}</Badge>
                      )}
                      {apt.triage ? (
                        <Badge variant="success" className="text-[10px]">
                          TTV: {apt.triage.bloodPressure || '-'}
                          {apt.triage.temperature ? ` · ${apt.triage.temperature}°C` : ''}
                        </Badge>
                      ) : (
                        apt.status === 'MENUNGGU' && (
                          <Badge variant="warning" className="text-[10px]">
                            Belum Triage
                          </Badge>
                        )
                      )}
                      {apt.satusehatEncounterId && (
                        <Badge variant="default" className="text-[10px]">
                          SATUSEHAT OK
                        </Badge>
                      )}
                      {apt.pcareRegistrationNo && (
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          PCare #{apt.pcareRegistrationNo}
                        </Badge>
                      )}
                      {apt.billing && (
                        <PaymentStatusBadge status={apt.billing.paymentStatus} />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-cyan-700">
                        {apt.doctor.user.name}
                      </span>
                      <span>• {apt.doctor.specialization}</span>
                      <span className="flex items-center gap-1">
                        • <Calendar className="h-3 w-3" />{' '}
                        {formatDateTime(apt.date)}
                      </span>
                    </p>
                    {apt.complaint && (
                      <p className="text-sm text-slate-700 line-clamp-2">
                        <span className="text-slate-400">Keluhan:</span>{' '}
                        {apt.complaint}
                      </p>
                    )}
                    {apt.medicalRecord && (
                      <p className="text-xs text-emerald-700 font-medium">
                        Diagnosis: {apt.medicalRecord.diagnosis}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons per Role */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(canCallOrCancel || isDoctor) &&
                    !apt.satusehatEncounterId &&
                    apt.status !== 'DIBATALKAN' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={syncEncounterMutation.isPending}
                        onClick={() => syncEncounterMutation.mutate(apt.id)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sync SATUSEHAT
                      </Button>
                    )}

                  {(canCallOrCancel || isDoctor) &&
                    apt.isBpjs &&
                    !apt.pcareRegistrationNo &&
                    apt.status !== 'DIBATALKAN' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={syncPendaftaranMutation.isPending}
                        onClick={() => syncPendaftaranMutation.mutate(apt.id)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Kirim PCare
                      </Button>
                    )}

                  {(isNurse || canBook) &&
                    ['MENUNGGU', 'DIPANGGIL'].includes(apt.status) && (
                      <Button
                        size="sm"
                        variant={apt.triage ? 'outline' : 'default'}
                        onClick={() => navigate(`/triage?aptId=${apt.id}`)}
                      >
                        {apt.triage ? 'Edit TTV' : 'Triage TTV'}
                      </Button>
                    )}

                  {!isKasir && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/patients/${apt.patient.id}`)}
                    >
                      Riwayat Pasien
                    </Button>
                  )}

                  {(canCallOrCancel || isDoctor) && apt.status === 'MENUNGGU' && (
                    <Button
                      size="sm"
                      onClick={() => callMutation.mutate(apt.id)}
                      disabled={callMutation.isPending}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil
                    </Button>
                  )}

                  {(canCallOrCancel || isDoctor) && apt.status === 'DIPANGGIL' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => recallMutation.mutate(apt.id)}
                      disabled={recallMutation.isPending}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil Ulang
                    </Button>
                  )}

                  {isDoctor && ['MENUNGGU', 'DIPANGGIL'].includes(apt.status) && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => navigate(`/consultation/${apt.id}`)}
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      Ruang Konsultasi
                    </Button>
                  )}

                  {isDoctor &&
                    apt.status === 'SELESAI' &&
                    !apt.medicalRecord?.prescription && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/consultation/${apt.id}`)}
                      >
                        Lengkapi Resep
                      </Button>
                    )}

                  {canCallOrCancel && apt.status === 'MENUNGGU' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => setCancelTarget(apt)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Batalkan
                    </Button>
                  )}

                  {(isKasir || role === 'SUPER_ADMIN') &&
                    apt.status === 'SELESAI' &&
                    (!apt.billing ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          navigate(`/billings?createFor=${apt.id}`)
                        }
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Buat Tagihan
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          navigate(`/billings?invoice=${apt.billing?.invoiceNumber}`)
                        }
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        {apt.billing.invoiceNumber}
                      </Button>
                    ))}
                </div>
              </CardContent>
            </Card>
          ))}

          <Card className="overflow-hidden">
            <DataTablePagination pagination={pagination} onPageChange={setPage} />
          </Card>
        </div>
      )}

      {/* Smart Appointment Booking Modal */}
      <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Buat Antrean / Janji Temu Baru</DialogTitle>
            <DialogDescription>
              Nomor antrean akan dibuat otomatis berdasarkan dokter dan tanggal
              kunjungan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleBookSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Pilih Pasien *</Label>
              <Select
                value={bookPatientId}
                onValueChange={(pid) => {
                  setBookPatientId(pid);
                  const found = patients.find((p) => p.id === pid);
                  if (found?.bpjsNo) {
                    setBookBpjsNo(found.bpjsNo);
                    setBookIsBpjs(true);
                  } else {
                    setBookBpjsNo('');
                    setBookIsBpjs(false);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih pasien terdaftar..." />
                </SelectTrigger>
                <SelectContent>
                  {patients.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.user.name} — {p.medicalRecordNo}
                      {p.bpjsNo ? ` (BPJS: ${p.bpjsNo})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Pilih Dokter *</Label>
              <Select value={bookDoctorId} onValueChange={setBookDoctorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih dokter tujuan..." />
                </SelectTrigger>
                <SelectContent>
                  {doctors.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.user.name} — {d.specialization} (
                      {formatRupiah(d.consultFee)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedDoctor && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Jadwal Praktek {selectedDoctor.user.name}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {DAYS_ORDER.filter((d) =>
                      Boolean(selectedDoctor.schedule?.[d])
                    ).map((d) => (
                      <Badge key={d} variant="outline" className="text-[11px]">
                        {DAY_LABELS_ID[d]} ({selectedDoctor.schedule[d]?.[0]}–
                        {selectedDoctor.schedule[d]?.[1]})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Tanggal &amp; Jam Kunjungan *</Label>
              <Input
                type="datetime-local"
                value={bookDateTime}
                onChange={(e) => setBookDateTime(e.target.value)}
                required
              />
              {scheduleValidation && (
                <Alert
                  variant={scheduleValidation.ok ? 'success' : 'destructive'}
                  className="py-2.5 px-3 text-xs"
                >
                  {scheduleValidation.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{scheduleValidation.message}</span>
                </Alert>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold text-slate-800">
                    Kunjungan Pasien BPJS Kesehatan (PCare)
                  </Label>
                  <p className="text-xs text-slate-500">
                    Kirim pendaftaran FKTP otomatis dan tandai antrean sebagai peserta JKN.
                  </p>
                </div>
                <Switch checked={bookIsBpjs} onCheckedChange={setBookIsBpjs} />
              </div>
              {bookIsBpjs && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Nomor Kartu BPJS (13 Digit)</Label>
                  <Input
                    value={bookBpjsNo}
                    maxLength={13}
                    placeholder="0001234567890"
                    onChange={(e) => setBookBpjsNo(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Keluhan Utama Pasien *</Label>
              <Textarea
                rows={3}
                value={bookComplaint}
                onChange={(e) => setBookComplaint(e.target.value)}
                placeholder="Contoh: Demam sejak 2 hari disertai batuk dan pilek"
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBookingOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={
                  createMutation.isPending ||
                  Boolean(scheduleValidation && !scheduleValidation.ok)
                }
              >
                {createMutation.isPending
                  ? 'Membuat Antrean...'
                  : 'Daftarkan Antrean'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Batalkan Janji Temu?"
        description={`Antrean #${String(cancelTarget?.queueNumber ?? 0).padStart(2, '0')} atas nama ${cancelTarget?.patient.user.name} akan dibatalkan.`}
        confirmLabel="Ya, Batalkan"
        loading={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
      />
    </div>
  );
}
