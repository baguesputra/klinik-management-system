import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HeartPulse,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Tv,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { doctorsApi } from '@/api/doctors.api';
import { integrationsApi } from '@/api/integrations.api';
import { patientsApi } from '@/api/patients.api';
import { useDebounce } from '@/hooks/useDebounce';
import { getApiErrorMessage } from '@/lib/axios';
import {
  calculateAge,
  DAY_LABELS_ID,
  formatTime,
  getDayKeyFromDate,
  getLocalDateKey,
} from '@/lib/format';
import type { Appointment, BloodType, BpjsPesertaInfo, Gender, Patient } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { AppointmentStatusBadge, GenderBadge } from '@/components/shared/StatusBadge';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

const COMPLAINT_CHIPS = [
  'Demam, batuk & pilek',
  'Kontrol tensi rutin (BPJS)',
  'Nyeri ulu hati / maag & mual',
  'Kontrol gula darah rutin',
  'Gatal / ruam alergi kulit',
  'Pusing & nyeri otot',
  'Konsultasi kesehatan umum',
];

function getTicketPoliPrefix(poli?: { code?: string | null; name?: string | null } | null): string {
  const rawCode = poli?.code?.trim() || '';
  if (rawCode.toUpperCase().startsWith('POLI-')) {
    const suffix = rawCode.slice(5).replace(/[^A-Za-z0-9]/g, '');
    if (suffix[0]) return suffix[0].toUpperCase();
  }
  const cleanCode = rawCode.replace(/[^A-Za-z0-9]/g, '');
  if (cleanCode[0]) return cleanCode[0].toUpperCase();
  const cleanName = (poli?.name || '').replace(/[^A-Za-z0-9]/g, '');
  return cleanName[0] ? cleanName[0].toUpperCase() : 'Q';
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printQueueTicket(apt: Appointment) {
  const win = window.open('', '_blank', 'width=420,height=560');
  if (!win) {
    toast.error('Pop-up cetak diblokir browser. Izinkan pop-up untuk mencetak tiket.');
    return;
  }

  const displayCode = `${getTicketPoliPrefix(apt.poli)}-${String(apt.queueNumber).padStart(2, '0')}`;
  const poliName = apt.poli?.name || 'Poli Umum';
  const issuedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Tiket Antrean ${escapeHtml(displayCode)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; color: #0f172a; }
    body { margin: 0; padding: 10px; width: 72mm; }
    .center { text-align: center; }
    .brand { font-size: 13px; font-weight: 800; letter-spacing: 0.02em; }
    .sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .divider { border-top: 1px dashed #94a3b8; margin: 10px 0; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; font-weight: 700; }
    .code { font-family: monospace; font-size: 42px; font-weight: 900; margin: 4px 0; letter-spacing: 0.04em; }
    .row { display: flex; justify-content: space-between; font-size: 11px; margin: 4px 0; gap: 8px; }
    .row .k { color: #475569; }
    .row .v { font-weight: 700; text-align: right; }
    .note { font-size: 10px; color: #475569; margin-top: 8px; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="center">
    <div class="brand">KLINIK MANAGEMENT SYSTEM</div>
    <div class="sub">Nomor Antrean Kunjungan</div>
  </div>
  <div class="divider"></div>
  <div class="center">
    <div class="label">KODE ANTREAN</div>
    <div class="code">${escapeHtml(displayCode)}</div>
    <div class="sub" style="font-weight:700;color:#0f172a;font-size:12px;">${escapeHtml(poliName)}</div>
  </div>
  <div class="divider"></div>
  <div class="row"><span class="k">Pasien</span><span class="v">${escapeHtml(apt.patient.user.name)}</span></div>
  <div class="row"><span class="k">No. RM</span><span class="v">${escapeHtml(apt.patient.medicalRecordNo)}</span></div>
  <div class="row"><span class="k">Dokter</span><span class="v">${escapeHtml(apt.doctor.user.name)}</span></div>
  <div class="row"><span class="k">Kategori</span><span class="v">${apt.isBpjs ? 'BPJS JKN' : 'Pasien Umum'}</span></div>
  <div class="row"><span class="k">Check-in</span><span class="v">${escapeHtml(issuedAt)}</span></div>
  <div class="divider"></div>
  <div class="center note">
    Harap menunggu panggilan ke Ruang Triage Perawat atau Poli pada layar TV ruang tunggu.
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

export function QuickCheckInPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = getLocalDateKey();
  const todayDayKey = getDayKeyFromDate(new Date());

  const [mode, setMode] = useState<'existing' | 'new'>('existing');

  // Search pasien terdaftar
  const [patientSearch, setPatientSearch] = useState('');
  const debouncedPatientSearch = useDebounce(patientSearch, 250);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [bpjsCheckResult, setBpjsCheckResult] = useState<BpjsPesertaInfo | null>(null);

  // Pasien baru inline
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDob, setNewDob] = useState('');
  const [newGender, setNewGender] = useState<Gender>('LAKI_LAKI');
  const [newBloodType, setNewBloodType] = useState<'NONE' | BloodType>('NONE');
  const [newNik, setNewNik] = useState('');
  const [newBpjsNo, setNewBpjsNo] = useState('');
  const [newAllergies, setNewAllergies] = useState('');
  const [newAddress, setNewAddress] = useState('');

  // Visit Details
  const [doctorId, setDoctorId] = useState('');
  const [complaint, setComplaint] = useState('');
  const [isBpjs, setIsBpjs] = useState(false);
  const [bpjsNo, setBpjsNo] = useState('');
  const [overrideSchedule, setOverrideSchedule] = useState(false);

  // Result Banner
  const [lastCreated, setLastCreated] = useState<{
    appointment: Appointment;
    isNewPatient: boolean;
    temporaryPassword?: string | null;
  } | null>(null);

  const doctorsQuery = useQuery({
    queryKey: ['quick-checkin-doctors'],
    queryFn: () => doctorsApi.getAll({ limit: 50 }),
  });

  const searchPatientsQuery = useQuery({
    queryKey: ['quick-checkin-patients', debouncedPatientSearch],
    queryFn: () =>
      patientsApi.getAll({
        search: debouncedPatientSearch || undefined,
        limit: 8,
      }),
    enabled: mode === 'existing',
  });

  const todayAppointmentsQuery = useQuery({
    queryKey: ['quick-checkin-today', today],
    queryFn: () =>
      appointmentsApi.getAll({
        date: today,
        limit: 40,
      }),
    refetchInterval: 15_000,
  });

  const selectedDoctor = useMemo(
    () => (doctorsQuery.data?.data ?? []).find((d) => d.id === doctorId),
    [doctorsQuery.data, doctorId]
  );

  const doctorOffToday = useMemo(() => {
    if (!selectedDoctor) return false;
    return !selectedDoctor.schedule?.[todayDayKey];
  }, [selectedDoctor, todayDayKey]);

  const checkBpjsMutation = useMutation({
    mutationFn: (payload: { nik?: string; bpjsNo?: string; patientId?: string }) =>
      integrationsApi.checkPeserta(payload),
    onSuccess: (res) => {
      setBpjsCheckResult(res);
      if (res.noKartu) {
        setBpjsNo(res.noKartu);
        if (mode === 'new' && !newBpjsNo) setNewBpjsNo(res.noKartu);
      }
      if (res.aktif) {
        setIsBpjs(true);
        toast.success(`Peserta BPJS AKTIF: ${res.nama} (${res.jnsKelas?.nama || '-'})`);
      } else {
        setIsBpjs(false);
        toast.warning(`Kepesertaan BPJS: ${res.ketAktif}`);
      }
      queryClient.invalidateQueries({ queryKey: ['quick-checkin-patients'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const checkInMutation = useMutation({
    mutationFn: appointmentsApi.quickCheckIn,
    onSuccess: (res) => {
      toast.success(
        `Antrean #${String(res.appointment.queueNumber).padStart(2, '0')} (${res.appointment.patient.user.name}) berhasil dibuat!`
      );
      setLastCreated(res);
      queryClient.invalidateQueries({ queryKey: ['quick-checkin-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });

      // Reset cepat untuk pasien berikutnya
      setSelectedPatient(null);
      setPatientSearch('');
      setBpjsCheckResult(null);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewDob('');
      setNewNik('');
      setNewBpjsNo('');
      setNewAllergies('');
      setNewAddress('');
      setComplaint('');
      setIsBpjs(false);
      setBpjsNo('');
      setOverrideSchedule(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleSelectPatient = (p: Patient) => {
    setSelectedPatient(p);
    setBpjsCheckResult(null);
    if (p.bpjsNo) {
      setBpjsNo(p.bpjsNo);
      setIsBpjs(p.bpjsStatus !== 'NONAKTIF');
    } else {
      setBpjsNo('');
      setIsBpjs(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorId) {
      toast.error('Pilih dokter / poli tujuan terlebih dahulu.');
      return;
    }
    if (complaint.trim().length < 3) {
      toast.error('Isi keluhan pasien minimal 3 karakter.');
      return;
    }
    if (doctorOffToday && !overrideSchedule) {
      toast.error(
        `Dokter tidak berjadwal hari ${DAY_LABELS_ID[todayDayKey]}. Centang "Izinkan Walk-In di Luar Jadwal" bila ingin tetap mendaftarkan.`
      );
      return;
    }

    const cleanBpjs = bpjsNo.trim();
    if (isBpjs && cleanBpjs && !/^\d{13}$/.test(cleanBpjs)) {
      toast.error('Nomor Kartu BPJS harus tepat 13 digit angka.');
      return;
    }

    if (mode === 'existing') {
      if (!selectedPatient) {
        toast.error('Cari dan pilih pasien terlebih dahulu.');
        return;
      }
      checkInMutation.mutate({
        patientId: selectedPatient.id,
        doctorId,
        poliId: selectedDoctor?.poliId || undefined,
        date: new Date().toISOString(),
        complaint: complaint.trim(),
        isBpjs,
        bpjsNo: isBpjs && cleanBpjs ? cleanBpjs : undefined,
        overrideSchedule,
      });
    } else {
      if (newName.trim().length < 2 || !newDob) {
        toast.error('Nama lengkap dan tanggal lahir pasien baru wajib diisi.');
        return;
      }
      if (newNik.trim() && !/^\d{16}$/.test(newNik.trim())) {
        toast.error('NIK harus tepat 16 digit angka.');
        return;
      }
      if (newBpjsNo.trim() && !/^\d{13}$/.test(newBpjsNo.trim())) {
        toast.error('No. Kartu BPJS harus tepat 13 digit angka.');
        return;
      }

      checkInMutation.mutate({
        newPatient: {
          name: newName.trim(),
          phone: newPhone.trim() || undefined,
          email: newEmail.trim() || undefined,
          dateOfBirth: newDob,
          gender: newGender,
          bloodType: newBloodType !== 'NONE' ? newBloodType : undefined,
          nik: newNik.trim() || undefined,
          bpjsNo: newBpjsNo.trim() || (isBpjs && cleanBpjs ? cleanBpjs : undefined),
          allergies: newAllergies.trim() || undefined,
          address: newAddress.trim() || undefined,
        },
        doctorId,
        poliId: selectedDoctor?.poliId || undefined,
        date: new Date().toISOString(),
        complaint: complaint.trim(),
        isBpjs,
        bpjsNo: isBpjs ? (cleanBpjs || newBpjsNo.trim() || undefined) : undefined,
        overrideSchedule,
      });
    }
  };

  const todayAppointments = todayAppointmentsQuery.data?.data ?? [];
  const waitingCount = todayAppointments.filter((a) => a.status === 'MENUNGGU').length;
  const untriagedCount = todayAppointments.filter(
    (a) => a.status === 'MENUNGGU' && !a.triage
  ).length;
  const bpjsCount = todayAppointments.filter((a) => a.isBpjs).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loket Pendaftaran Cepat (1-Layar)"
        description={`Walk-in & check-in hari ini (${DAY_LABELS_ID[todayDayKey]}) tanpa pindah halaman antara data pasien dan antrean.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
            >
              <Tv className="h-4 w-4" />
              TV Antrean
            </Button>
            <Button variant="outline" onClick={() => navigate('/triage')}>
              <Activity className="h-4 w-4" />
              Workbench Triage
            </Button>
            <Button variant="outline" onClick={() => navigate('/appointments')}>
              <CalendarClock className="h-4 w-4" />
              Papan Antrean Lengkap
            </Button>
          </div>
        }
      />

      {lastCreated && (
        <Alert variant="success" className="justify-between flex-wrap gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-bold text-emerald-950">
                Antrean #{String(lastCreated.appointment.queueNumber).padStart(2, '0')} Berhasil Terbit —{' '}
                {lastCreated.appointment.patient.user.name} ({lastCreated.appointment.patient.medicalRecordNo})
              </p>
              <p className="text-xs text-emerald-900">
                Tujuan: {lastCreated.appointment.doctor.user.name}
                {lastCreated.appointment.poli ? ` • ${lastCreated.appointment.poli.name}` : ''}
                {lastCreated.appointment.isBpjs ? ' • Peserta BPJS JKN' : ' • Pasien Umum'}
              </p>
              {lastCreated.isNewPatient && (
                <p className="text-xs font-mono bg-white/80 inline-block px-2 py-1 rounded border border-emerald-200">
                  Pasien Baru • No. RM: {lastCreated.appointment.patient.medicalRecordNo}
                  {lastCreated.temporaryPassword ? ` • Sandi Portal: ${lastCreated.temporaryPassword}` : ''}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => printQueueTicket(lastCreated.appointment)}
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Tiket Antrean
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`/triage?aptId=${lastCreated.appointment.id}`)}
            >
              Arahkan ke Triage Perawat <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setLastCreated(null)}>
              Tutup
            </Button>
          </div>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KIRI: Form Check-In Pasien */}
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">Registrasi Kunjungan Hari Ini</CardTitle>
              <Tabs
                value={mode}
                onValueChange={(v) => setMode(v as 'existing' | 'new')}
              >
                <TabsList>
                  <TabsTrigger value="existing">
                    <UserCheck className="h-3.5 w-3.5" />
                    Pasien Terdaftar
                  </TabsTrigger>
                  <TabsTrigger value="new">
                    <UserPlus className="h-3.5 w-3.5" />
                    Pasien Baru + Antre
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>

          <CardContent className="p-5">
            <form onSubmit={handleSubmit} className="space-y-5">
              {mode === 'existing' ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Cari Pasien (Nama / No. RM / NIK / No. BPJS / HP)</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        autoFocus
                        className="pl-9"
                        value={patientSearch}
                        onChange={(e) => setPatientSearch(e.target.value)}
                        placeholder="Ketik minimal 1 kata kunci untuk filter otomatis..."
                      />
                    </div>
                  </div>

                  {selectedPatient ? (
                    <div className="rounded-xl border-2 border-cyan-500 bg-cyan-50/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-slate-900">{selectedPatient.user.name}</p>
                            <span className="font-mono text-xs bg-white px-2 py-0.5 rounded border border-slate-200 font-semibold">
                              {selectedPatient.medicalRecordNo}
                            </span>
                            <GenderBadge gender={selectedPatient.gender} />
                            <Badge variant="outline">
                              {calculateAge(selectedPatient.dateOfBirth)} thn
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            NIK: <span className="font-mono">{selectedPatient.nik || '-'}</span> •
                            BPJS: <span className="font-mono">{selectedPatient.bpjsNo || '-'}</span> •
                            HP: {selectedPatient.user.phone || '-'}
                          </p>
                          {selectedPatient.allergies && (
                            <p className="text-xs font-semibold text-rose-700 mt-1 flex items-center gap-1">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Alergi: {selectedPatient.allergies}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(selectedPatient.nik || selectedPatient.bpjsNo) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={checkBpjsMutation.isPending}
                              onClick={() =>
                                checkBpjsMutation.mutate({
                                  nik: selectedPatient.nik || undefined,
                                  bpjsNo: selectedPatient.bpjsNo || undefined,
                                  patientId: selectedPatient.id,
                                })
                              }
                            >
                              <HeartPulse className="h-3.5 w-3.5 text-emerald-600" />
                              {checkBpjsMutation.isPending ? 'Mengecek...' : 'Cek BPJS'}
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedPatient(null);
                              setBpjsCheckResult(null);
                            }}
                          >
                            Ganti
                          </Button>
                        </div>
                      </div>

                      {bpjsCheckResult && (
                        <div
                          className={`rounded-lg px-3 py-2 text-xs flex items-center justify-between ${
                            bpjsCheckResult.aktif
                              ? 'bg-emerald-100/70 text-emerald-900'
                              : 'bg-rose-100/80 text-rose-900'
                          }`}
                        >
                          <span>
                            Status JKN: <strong>{bpjsCheckResult.ketAktif}</strong> •{' '}
                            {bpjsCheckResult.jnsKelas?.nama || '-'}
                          </span>
                          <span className="font-mono">{bpjsCheckResult.noKartu}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
                      {searchPatientsQuery.isLoading ? (
                        <div className="p-3 space-y-2">
                          <Skeleton className="h-8 w-full" />
                          <Skeleton className="h-8 w-full" />
                        </div>
                      ) : (searchPatientsQuery.data?.data ?? []).length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500 space-y-2">
                          <p>Pasien tidak ditemukan.</p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setNewName(patientSearch);
                              setMode('new');
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Daftarkan sebagai Pasien Baru
                          </Button>
                        </div>
                      ) : (
                        (searchPatientsQuery.data?.data ?? []).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelectPatient(p)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-cyan-50/70 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {p.user.name}{' '}
                                <span className="font-mono text-xs font-normal text-slate-500">
                                  ({p.medicalRecordNo})
                                </span>
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {p.nik ? `NIK: ${p.nik}` : 'NIK kosong'} •{' '}
                                {p.user.phone || 'Tanpa HP'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {p.bpjsNo && (
                                <Badge variant="success" className="text-[10px]">
                                  BPJS
                                </Badge>
                              )}
                              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Nama Lengkap *</Label>
                      <Input
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Nama sesuai KTP"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>No. HP / WhatsApp</Label>
                      <Input
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="0812..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label>Tanggal Lahir *</Label>
                      <Input
                        type="date"
                        value={newDob}
                        onChange={(e) => setNewDob(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Jenis Kelamin *</Label>
                      <Select
                        value={newGender}
                        onValueChange={(v) => setNewGender(v as Gender)}
                      >
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                          <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Gol. Darah</Label>
                      <Select
                        value={newBloodType}
                        onValueChange={(v) => setNewBloodType(v as 'NONE' | BloodType)}
                      >
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">Belum Tahu</SelectItem>
                          <SelectItem value="A">A</SelectItem>
                          <SelectItem value="B">B</SelectItem>
                          <SelectItem value="AB">AB</SelectItem>
                          <SelectItem value="O">O</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>NIK (16 Digit)</Label>
                      <Input
                        maxLength={16}
                        value={newNik}
                        onChange={(e) => setNewNik(e.target.value)}
                        placeholder="3271..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>No. Kartu BPJS (13 Digit)</Label>
                      <div className="flex gap-1.5">
                        <Input
                          maxLength={13}
                          value={newBpjsNo}
                          onChange={(e) => {
                            setNewBpjsNo(e.target.value);
                            setBpjsNo(e.target.value);
                          }}
                          placeholder="0001..."
                        />
                        {(newNik.trim() || newBpjsNo.trim()) && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={checkBpjsMutation.isPending}
                            onClick={() =>
                              checkBpjsMutation.mutate({
                                nik: newNik.trim() || undefined,
                                bpjsNo: newBpjsNo.trim() || undefined,
                              })
                            }
                          >
                            Cek
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Email (Opsional)</Label>
                      <Input
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="Kosongkan jika pasien tidak punya email"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Riwayat Alergi (Opsional)</Label>
                      <Input
                        value={newAllergies}
                        onChange={(e) => setNewAllergies(e.target.value)}
                        placeholder="Misal: Penisilin, Kacang"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Alamat Singkat (Opsional)</Label>
                    <Input
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                      placeholder="Alamat tempat tinggal"
                    />
                  </div>
                </div>
              )}

              {/* Dokter, Keluhan & BPJS */}
              <div className="border-t border-slate-100 pt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label>Poli &amp; Dokter Tujuan *</Label>
                  <Select value={doctorId} onValueChange={setDoctorId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih dokter / poli yang bertugas..." />
                    </SelectTrigger>
                    <SelectContent>
                      {(doctorsQuery.data?.data ?? []).map((d) => {
                        const slot = d.schedule?.[todayDayKey];
                        return (
                          <SelectItem key={d.id} value={d.id}>
                            {d.user.name} — {d.poli?.name || d.specialization}{' '}
                            {slot ? `(Praktek ${slot[0]}–${slot[1]})` : '(Di Luar Jadwal Hari Ini)'}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>

                  {doctorOffToday && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <span>
                        Dokter tidak berjadwal hari {DAY_LABELS_ID[todayDayKey]}. Aktifkan walk-in darurat?
                      </span>
                      <label className="flex items-center gap-2 font-semibold cursor-pointer">
                        <Switch
                          checked={overrideSchedule}
                          onCheckedChange={setOverrideSchedule}
                        />
                        Izinkan Walk-In
                      </label>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Keluhan Utama *</Label>
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {COMPLAINT_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setComplaint(chip)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] cursor-pointer transition-colors ${
                          complaint === chip
                            ? 'border-cyan-500 bg-cyan-50 text-cyan-800 font-semibold'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    rows={2}
                    value={complaint}
                    onChange={(e) => setComplaint(e.target.value)}
                    placeholder="Ketik atau pilih chip keluhan pasien..."
                    required
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Kunjungan Peserta BPJS Kesehatan (PCare)
                      </p>
                      <p className="text-xs text-slate-500">
                        Otomatis kirim pendaftaran PCare &amp; tandai antrean sebagai BPJS.
                      </p>
                    </div>
                    <Switch checked={isBpjs} onCheckedChange={setIsBpjs} />
                  </div>
                  {isBpjs && (
                    <div className="space-y-1">
                      <Label className="text-xs">Nomor Kartu BPJS (13 Digit)</Label>
                      <Input
                        maxLength={13}
                        value={bpjsNo}
                        onChange={(e) => setBpjsNo(e.target.value)}
                        placeholder="0001234567890"
                        className="bg-white"
                      />
                    </div>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full font-bold"
                disabled={checkInMutation.isPending}
              >
                <ShieldCheck className="h-4 w-4" />
                {checkInMutation.isPending
                  ? 'Menerbitkan Nomor Antrean...'
                  : 'Daftarkan Antrean Hari Ini'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* KANAN: Monitor Antrean Hari Ini */}
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Card className="p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Menunggu</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{waitingCount}</p>
            </Card>
            <Card className="p-3.5 border-amber-200 bg-amber-50/40">
              <p className="text-[11px] font-medium text-amber-800">Belum Triage</p>
              <p className="text-2xl font-bold text-amber-700 tabular-nums">{untriagedCount}</p>
            </Card>
            <Card className="p-3.5 border-emerald-200 bg-emerald-50/40">
              <p className="text-[11px] font-medium text-emerald-800">Pasien BPJS</p>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">{bpjsCount}</p>
            </Card>
          </div>

          <Card>
            <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold">
                Antrean Hari Ini ({todayAppointments.length})
              </CardTitle>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => todayAppointmentsQuery.refetch()}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${todayAppointmentsQuery.isFetching ? 'animate-spin' : ''}`}
                />
              </Button>
            </CardHeader>
            <CardContent className="p-3 space-y-2 max-h-[540px] overflow-y-auto">
              {todayAppointmentsQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : todayAppointments.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  Belum ada antrean terdaftar hari ini.
                </p>
              ) : (
                todayAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="rounded-xl border border-slate-200/80 p-3 flex items-start justify-between gap-2 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded">
                          #{String(apt.queueNumber).padStart(2, '0')}
                        </span>
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {apt.patient.user.name}
                        </p>
                        <AppointmentStatusBadge status={apt.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {apt.doctor.user.name} • {formatTime(apt.date)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {apt.triage ? (
                          <Badge variant="success" className="text-[10px]">
                            Sudah Triage
                          </Badge>
                        ) : apt.status === 'MENUNGGU' ? (
                          <Badge variant="warning" className="text-[10px]">
                            Menunggu Triage
                          </Badge>
                        ) : null}
                        {apt.isBpjs && (
                          <Badge variant="indigo" className="text-[10px]">
                            BPJS
                          </Badge>
                        )}
                      </div>
                    </div>
                    {apt.status !== 'SELESAI' && apt.status !== 'DIBATALKAN' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 text-xs"
                        onClick={() => navigate(`/triage?aptId=${apt.id}`)}
                      >
                        Triage
                      </Button>
                    )}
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
