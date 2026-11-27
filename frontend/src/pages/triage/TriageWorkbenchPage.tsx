import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  Megaphone,
  RefreshCw,
  Search,
  Thermometer,
  Wind,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { doctorsApi } from '@/api/doctors.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  calculateAge,
  calculateBmi,
  formatTime,
  getLocalDateKey,
} from '@/lib/format';
import type { Appointment } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { AppointmentStatusBadge, GenderBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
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

export function TriageWorkbenchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const today = getLocalDateKey();

  const bpInputRef = useRef<HTMLInputElement | null>(null);

  const [filterMode, setFilterMode] = useState<'untriaged' | 'triaged' | 'all'>('untriaged');
  const [doctorFilter, setDoctorFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('aptId'));

  // Triage Form State
  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [temperature, setTemperature] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [allergyNotes, setAllergyNotes] = useState('');
  const [triageNotes, setTriageNotes] = useState('');
  const [updatePatientAllergies, setUpdatePatientAllergies] = useState(true);

  const doctorsQuery = useQuery({
    queryKey: ['triage-doctors'],
    queryFn: () => doctorsApi.getAll({ limit: 50 }),
  });

  const queueQuery = useQuery({
    queryKey: ['triage-queue', today, doctorFilter],
    queryFn: () =>
      appointmentsApi.getAll({
        date: today,
        limit: 60,
        doctorId: doctorFilter !== 'ALL' ? doctorFilter : undefined,
      }),
    refetchInterval: autoRefresh ? 15_000 : false,
  });

  const allToday = useMemo(
    () =>
      (queueQuery.data?.data ?? []).filter(
        (a) => a.status !== 'DIBATALKAN' && a.status !== 'SELESAI'
      ),
    [queueQuery.data]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allToday.filter((a) => {
      if (filterMode === 'untriaged' && a.triage) return false;
      if (filterMode === 'triaged' && !a.triage) return false;
      if (q) {
        const matchName = a.patient.user.name.toLowerCase().includes(q);
        const matchRm = a.patient.medicalRecordNo.toLowerCase().includes(q);
        if (!matchName && !matchRm) return false;
      }
      return true;
    });
  }, [allToday, filterMode, search]);

  // Auto-select pertama jika belum memilih
  useEffect(() => {
    const paramId = searchParams.get('aptId');
    if (paramId && allToday.some((a) => a.id === paramId)) {
      setSelectedId(paramId);
      setFilterMode('all');
      searchParams.delete('aptId');
      setSearchParams(searchParams, { replace: true });
      return;
    }
    if (!selectedId && filteredList.length > 0) {
      setSelectedId(filteredList[0].id);
    }
  }, [allToday, filteredList, selectedId, searchParams, setSearchParams]);

  const selectedApt: Appointment | null = useMemo(
    () => allToday.find((a) => a.id === selectedId) ?? null,
    [allToday, selectedId]
  );

  // Isi form ketika pasien berganti
  useEffect(() => {
    if (!selectedApt) return;
    const t = selectedApt.triage;
    setBloodPressure(t?.bloodPressure ?? '');
    setHeartRate(t?.heartRate ? String(t.heartRate) : '');
    setRespiratoryRate(t?.respiratoryRate ? String(t.respiratoryRate) : '');
    setTemperature(t?.temperature ? String(t.temperature) : '');
    setSpo2(t?.spo2 ? String(t.spo2) : '');
    setWeight(t?.weight ? String(t.weight) : '');
    setHeight(t?.height ? String(t.height) : '');
    setChiefComplaint(t?.chiefComplaint ?? selectedApt.complaint ?? '');
    setAllergyNotes(t?.allergyNotes ?? selectedApt.patient.allergies ?? '');
    setTriageNotes(t?.triageNotes ?? '');
    setUpdatePatientAllergies(true);
    setTimeout(() => bpInputRef.current?.focus(), 60);
  }, [selectedApt?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const bmi = useMemo(
    () =>
      calculateBmi(
        weight ? Number(weight) : undefined,
        height ? Number(height) : undefined
      ),
    [weight, height]
  );

  // Deteksi abnormal TTV realtime
  const vitalAlerts = useMemo(() => {
    const warnings: string[] = [];
    if (bloodPressure.includes('/')) {
      const [sys, dia] = bloodPressure.split('/').map(Number);
      if (sys >= 140 || dia >= 90) warnings.push(`Tekanan Darah Tinggi (${bloodPressure} mmHg)`);
      else if (sys > 0 && sys < 90) warnings.push(`Hipotensi (${bloodPressure} mmHg)`);
    }
    const tempNum = Number(temperature);
    if (tempNum >= 37.5) warnings.push(`Demam (${tempNum}°C)`);
    const spo2Num = Number(spo2);
    if (spo2Num > 0 && spo2Num < 95) warnings.push(`SpO₂ Rendah (${spo2Num}%)`);
    const hrNum = Number(heartRate);
    if (hrNum > 100) warnings.push(`Takikardia (${hrNum} x/mnt)`);
    return warnings;
  }, [bloodPressure, temperature, spo2, heartRate]);

  const saveTriageMutation = useMutation({
    mutationFn: ({
      appointmentId,
      advanceNext,
    }: {
      appointmentId: string;
      advanceNext: boolean;
    }) =>
      appointmentsApi
        .saveTriage(appointmentId, {
          bloodPressure: bloodPressure.trim() || null,
          heartRate: heartRate ? Number(heartRate) : null,
          respiratoryRate: respiratoryRate ? Number(respiratoryRate) : null,
          temperature: temperature ? Number(temperature) : null,
          spo2: spo2 ? Number(spo2) : null,
          weight: weight ? Number(weight) : null,
          height: height ? Number(height) : null,
          chiefComplaint: chiefComplaint.trim() || null,
          allergyNotes: allergyNotes.trim() || null,
          triageNotes: triageNotes.trim() || null,
          updatePatientAllergies,
        })
        .then((res) => ({ res, advanceNext })),
    onSuccess: ({ res, advanceNext }) => {
      toast.success(
        `Triage #${String(res.queueNumber).padStart(2, '0')} (${res.patient.user.name}) tersimpan!`
      );
      queryClient.invalidateQueries({ queryKey: ['triage-queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['quick-checkin-today'] });
      queryClient.invalidateQueries({ queryKey: ['consultation-appointment', res.id] });

      if (advanceNext) {
        const nextUntriaged = allToday.find((a) => a.id !== res.id && !a.triage);
        if (nextUntriaged) {
          setSelectedId(nextUntriaged.id);
        } else {
          toast.info('Semua pasien aktif hari ini sudah selesai triage.');
        }
      }
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const callMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, {
        status: 'DIPANGGIL',
        callTarget: 'TRIAGE',
      }),
    onSuccess: (apt) => {
      toast.success(`Antrean #${String(apt.queueNumber).padStart(2, '0')} dipanggil ke ruang periksa.`);
      queryClient.invalidateQueries({ queryKey: ['triage-queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const recallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, { callTarget: 'TRIAGE' }),
    onSuccess: (apt) => {
      toast.success(
        `Panggilan ulang #${String(apt.queueNumber).padStart(2, '0')} dikirim ke TV Antrean.`
      );
      queryClient.invalidateQueries({ queryKey: ['triage-queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleSave = (advanceNext: boolean) => {
    if (!selectedApt) return;
    saveTriageMutation.mutate({ appointmentId: selectedApt.id, advanceNext });
  };

  const untriagedCount = allToday.filter((a) => !a.triage).length;
  const triagedCount = allToday.filter((a) => Boolean(a.triage)).length;

  return (
    <div
      className="space-y-6"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && selectedApt) {
          e.preventDefault();
          handleSave(true);
        }
      }}
    >
      <PageHeader
        title="Workbench Triage & Pengkajian Awal Perawat"
        description="Input Tanda Vital (TTV) dengan cepat menggunakan Tab & Enter; hasil otomatis masuk ke form Dokter."
        actions={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
              <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} id="triage-auto" />
              <Label htmlFor="triage-auto" className="text-xs cursor-pointer">
                Auto-refresh 15 dtk
              </Label>
            </div>
            <Button variant="outline" size="icon" onClick={() => queueQuery.refetch()}>
              <RefreshCw className={`h-4 w-4 ${queueQuery.isFetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        }
      />

      {/* Ringkasan */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Total Antrean Aktif</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">{allToday.length}</p>
          </div>
          <ClipboardCheck className="h-6 w-6 text-cyan-600" />
        </Card>
        <Card className="p-4 flex items-center justify-between border-amber-200 bg-amber-50/40">
          <div>
            <p className="text-xs text-amber-800">Belum Triage</p>
            <p className="text-2xl font-bold text-amber-700 tabular-nums">{untriagedCount}</p>
          </div>
          <Activity className="h-6 w-6 text-amber-600" />
        </Card>
        <Card className="p-4 flex items-center justify-between border-emerald-200 bg-emerald-50/40">
          <div>
            <p className="text-xs text-emerald-800">Siap Masuk Dokter</p>
            <p className="text-2xl font-bold text-emerald-700 tabular-nums">{triagedCount}</p>
          </div>
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        </Card>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KIRI: Antrean */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100 space-y-3 pb-4">
            <Tabs
              value={filterMode}
              onValueChange={(v) => setFilterMode(v as 'untriaged' | 'triaged' | 'all')}
            >
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="untriaged">Belum ({untriagedCount})</TabsTrigger>
                <TabsTrigger value="triaged">Sudah ({triagedCount})</TabsTrigger>
                <TabsTrigger value="all">Semua ({allToday.length})</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  className="pl-8 h-9 text-xs"
                  placeholder="Cari nama / No. RM..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={doctorFilter} onValueChange={setDoctorFilter}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Semua Dokter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Dokter</SelectItem>
                  {(doctorsQuery.data?.data ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>

          <CardContent className="p-3 space-y-2 max-h-[580px] overflow-y-auto">
            {queueQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : filteredList.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                Tidak ada pasien dalam daftar ini.
              </p>
            ) : (
              filteredList.map((apt) => {
                const isSelected = apt.id === selectedId;
                return (
                  <button
                    key={apt.id}
                    type="button"
                    onClick={() => setSelectedId(apt.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-50/70 ring-1 ring-cyan-500/30'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-cyan-800 bg-white border border-cyan-200 px-1.5 py-0.5 rounded">
                            #{String(apt.queueNumber).padStart(2, '0')}
                          </span>
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {apt.patient.user.name}
                          </p>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {apt.doctor.user.name} • {formatTime(apt.date)}
                        </p>
                      </div>
                      <AppointmentStatusBadge status={apt.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {apt.triage ? (
                        <Badge variant="success" className="text-[10px]">
                          TD {apt.triage.bloodPressure || '-'} • Suhu {apt.triage.temperature || '-'}°C
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">
                          Belum Diperiksa Perawat
                        </Badge>
                      )}
                      {apt.isBpjs && (
                        <Badge variant="indigo" className="text-[10px]">
                          BPJS
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* KANAN: Input Form TTV */}
        <div className="lg:col-span-7">
          {!selectedApt ? (
            <Card>
              <CardContent className="py-12">
                <EmptyState
                  icon={ClipboardCheck}
                  title="Pilih pasien di sebelah kiri"
                  description="Klik salah satu pasien dari daftar antrean hari ini untuk mulai mengisi tanda vital (TTV) dan skrining alergi."
                />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold bg-cyan-600 text-white px-2.5 py-0.5 rounded-lg">
                        #{String(selectedApt.queueNumber).padStart(2, '0')}
                      </span>
                      <CardTitle className="text-lg">{selectedApt.patient.user.name}</CardTitle>
                      <span className="font-mono text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {selectedApt.patient.medicalRecordNo}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                      {selectedApt.patient.gender && <GenderBadge gender={selectedApt.patient.gender} />}
                      {selectedApt.patient.dateOfBirth && (
                        <span>{calculateAge(selectedApt.patient.dateOfBirth)} tahun</span>
                      )}
                      <span>• Tujuan: {selectedApt.doctor.user.name}</span>
                    </p>
                  </div>

                  {selectedApt.status === 'MENUNGGU' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={callMutation.isPending}
                      onClick={() => callMutation.mutate(selectedApt.id)}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil Pasien
                    </Button>
                  )}
                  {selectedApt.status === 'DIPANGGIL' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={recallMutation.isPending}
                      onClick={() => recallMutation.mutate(selectedApt.id)}
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Panggil Ulang
                    </Button>
                  )}
                </div>

                {selectedApt.patient.allergies && (
                  <Alert variant="destructive" className="mt-3 py-2.5 px-3.5">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span className="text-xs font-semibold">
                      Alergi tercatat di profil: {selectedApt.patient.allergies}
                    </span>
                  </Alert>
                )}
              </CardHeader>

              <CardContent className="p-5 space-y-5">
                {vitalAlerts.length > 0 && (
                  <Alert variant="warning" className="py-2.5 px-4">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <strong>Perhatian Tanda Vital Abnormal:</strong> {vitalAlerts.join(' • ')}
                    </div>
                  </Alert>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1">
                      <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
                      Tekanan Darah
                    </Label>
                    <Input
                      ref={bpInputRef}
                      placeholder="120/80"
                      value={bloodPressure}
                      onChange={(e) => setBloodPressure(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Nadi (x/mnt)</Label>
                    <Input
                      type="number"
                      placeholder="80"
                      value={heartRate}
                      onChange={(e) => setHeartRate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1">
                      <Wind className="h-3.5 w-3.5 text-cyan-600" />
                      Napas / RR
                    </Label>
                    <Input
                      type="number"
                      placeholder="20"
                      value={respiratoryRate}
                      onChange={(e) => setRespiratoryRate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1">
                      <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                      Suhu (°C)
                    </Label>
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="36.8"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">SpO₂ (%)</Label>
                    <Input
                      type="number"
                      min={50}
                      max={100}
                      placeholder="98"
                      value={spo2}
                      onChange={(e) => setSpo2(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Berat Badan (kg)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="65"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tinggi Badan (cm)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="170"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                    />
                  </div>
                </div>

                {bmi && (
                  <Alert variant="info" className="py-2 px-3.5 text-xs">
                    <Activity className="h-4 w-4 text-cyan-600 shrink-0" />
                    <span>
                      IMT Otomatis: <strong>{bmi.bmi}</strong> — <strong>{bmi.label}</strong>
                    </span>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Keluhan / Anamnesis Awal</Label>
                  <Textarea
                    rows={2}
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    placeholder="Keluhan utama dan lama gejala..."
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Skrining Alergi Obat / Makanan</Label>
                    <Input
                      className="bg-white"
                      value={allergyNotes}
                      onChange={(e) => setAllergyNotes(e.target.value)}
                      placeholder="Kosongkan jika tidak ada alergi"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <Switch
                      checked={updatePatientAllergies}
                      onCheckedChange={setUpdatePatientAllergies}
                    />
                    Sinkronkan catatan alergi ke profil permanen pasien
                  </label>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Catatan Tambahan Perawat (Opsional)</Label>
                  <Input
                    value={triageNotes}
                    onChange={(e) => setTriageNotes(e.target.value)}
                    placeholder="Misal: Prioritas lansia / pasien nyeri sedang / siap periksa"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">
                    Tips: Gunakan <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600 font-mono">Tab</kbd> antar kolom &amp;{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600 font-mono">Ctrl+Enter</kbd> simpan &amp; lanjut.
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saveTriageMutation.isPending}
                      onClick={() => handleSave(false)}
                    >
                      Simpan Triage
                    </Button>
                    <Button
                      type="button"
                      disabled={saveTriageMutation.isPending}
                      onClick={() => handleSave(true)}
                    >
                      {saveTriageMutation.isPending
                        ? 'Menyimpan...'
                        : 'Simpan & Lanjut Berikutnya'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
