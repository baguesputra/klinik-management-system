import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HeartPulse,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Send,
  Stethoscope,
  Thermometer,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { integrationsApi } from '@/api/integrations.api';
import { medicinesApi } from '@/api/medicines.api';
import { patientsApi } from '@/api/patients.api';
import { prescriptionsApi } from '@/api/prescriptions.api';
import { useDebounce } from '@/hooks/useDebounce';
import { getApiErrorMessage } from '@/lib/axios';
import {
  calculateAge,
  calculateBmi,
  formatDateTime,
  formatRupiah,
} from '@/lib/format';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  AppointmentStatusBadge,
  GenderBadge,
  PrescriptionStatusBadge,
} from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface DraftPrescriptionItem {
  medicineId: string;
  quantity: number;
  dosage: string;
  notes: string;
}

const DOSAGE_PRESETS = [
  '3x1 sesudah makan',
  '2x1 sesudah makan',
  '1x1 malam',
  '3x1 sebelum makan',
  '1x1 pagi',
];

export function ConsultationPage() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2>(1);
  const [createdRecordId, setCreatedRecordId] = useState<string | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);

  // Step 1 form state
  const [bloodPressure, setBloodPressure] = useState('');
  const [temperature, setTemperature] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [icdSearch, setIcdSearch] = useState('');
  const [icd10Code, setIcd10Code] = useState('');
  const [icd10Display, setIcd10Display] = useState('');
  const [showIcdDropdown, setShowIcdDropdown] = useState(false);
  const [dischargeStatus, setDischargeStatus] = useState('3');
  const [referralFacility, setReferralFacility] = useState('0112R001');
  const [referralPoli, setReferralPoli] = useState('INT');
  const [referralReason, setReferralReason] = useState('');
  const debouncedIcdSearch = useDebounce(icdSearch, 250);

  // Step 2 form state
  const [rxNotes, setRxNotes] = useState('');
  const [rxItems, setRxItems] = useState<DraftPrescriptionItem[]>([
    { medicineId: '', quantity: 10, dosage: '3x1 sesudah makan', notes: '' },
  ]);

  const appointmentQuery = useQuery({
    queryKey: ['consultation-appointment', appointmentId],
    queryFn: () => appointmentsApi.getById(appointmentId!),
    enabled: Boolean(appointmentId),
  });

  const patientId = appointmentQuery.data?.patient.id;

  const patientQuery = useQuery({
    queryKey: ['consultation-patient', patientId],
    queryFn: () => patientsApi.getById(patientId!),
    enabled: Boolean(patientId),
  });

  const recordsQuery = useQuery({
    queryKey: ['consultation-records', patientId],
    queryFn: () => patientsApi.getMedicalRecords(patientId!),
    enabled: Boolean(patientId),
  });

  const medicinesQuery = useQuery({
    queryKey: ['consultation-medicines'],
    queryFn: () => medicinesApi.getAll({ limit: 100, isActive: 'true' }),
  });

  const icdQuery = useQuery({
    queryKey: ['icd10-search', debouncedIcdSearch],
    queryFn: () => integrationsApi.searchIcd10(debouncedIcdSearch, 12),
  });

  const pcareRefQuery = useQuery({
    queryKey: ['pcare-references'],
    queryFn: integrationsApi.getPcareReferences,
  });

  useEffect(() => {
    const existingRecordId = appointmentQuery.data?.medicalRecord?.id;
    if (existingRecordId) {
      setCreatedRecordId(existingRecordId);
      setStep(2);
    }
  }, [appointmentQuery.data]);

  const bmi = useMemo(
    () =>
      calculateBmi(
        weight ? Number(weight) : undefined,
        height ? Number(height) : undefined
      ),
    [weight, height]
  );

  const medicines = useMemo(
    () => medicinesQuery.data?.data ?? [],
    [medicinesQuery.data]
  );
  const medicineMap = useMemo(
    () => new Map(medicines.map((m) => [m.id, m])),
    [medicines]
  );

  const estimatedRxTotal = useMemo(() => {
    return rxItems.reduce((sum, item) => {
      const med = medicineMap.get(item.medicineId);
      if (!med) return sum;
      return sum + Number(med.price) * (item.quantity || 0);
    }, 0);
  }, [rxItems, medicineMap]);

  const createRecordMutation = useMutation({
    mutationFn: (payload: Parameters<typeof patientsApi.createMedicalRecord>[1]) =>
      patientsApi.createMedicalRecord(patientId!, payload),
    onSuccess: (record) => {
      toast.success('Rekam medis disimpan. Lanjutkan pembuatan resep obat.');
      setCreatedRecordId(record.id);
      setStep(2);
      queryClient.invalidateQueries({
        queryKey: ['consultation-appointment', appointmentId],
      });
      queryClient.invalidateQueries({
        queryKey: ['consultation-records', patientId],
      });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const createRxMutation = useMutation({
    mutationFn: prescriptionsApi.create,
    onSuccess: () => {
      toast.success('Resep berhasil dikirim ke bagian farmasi!');
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      queryClient.invalidateQueries({
        queryKey: ['consultation-appointment', appointmentId],
      });
      navigate('/appointments');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const syncRecordSatusehatMutation = useMutation({
    mutationFn: (recordId: string) => integrationsApi.syncMedicalRecord(recordId),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(`Condition & Observation SATUSEHAT tersinkron (${res.satusehatConditionId || 'OK'})`);
      } else {
        toast.error(res.error || 'Gagal sinkronisasi rekam medis ke SATUSEHAT');
      }
      queryClient.invalidateQueries({ queryKey: ['consultation-appointment', appointmentId] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const syncKunjunganPcareMutation = useMutation({
    mutationFn: (recordId: string) => integrationsApi.syncKunjungan(recordId),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(`Kunjungan PCare BPJS terkirim (${res.externalId || 'OK'})`);
      } else {
        toast.error(res.error || 'Gagal kirim kunjungan ke PCare BPJS');
      }
      queryClient.invalidateQueries({ queryKey: ['consultation-appointment', appointmentId] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointmentId || !patientId) return;
    if (diagnosis.trim().length < 3) {
      toast.error('Diagnosis utama minimal 3 karakter.');
      return;
    }

    const isReferral = dischargeStatus === '4' || dischargeStatus === '6';
    createRecordMutation.mutate({
      appointmentId,
      diagnosis: diagnosis.trim(),
      ...(icd10Code.trim() && { icd10Code: icd10Code.trim() }),
      ...(icd10Display.trim() && { icd10Display: icd10Display.trim() }),
      dischargeStatus,
      ...(isReferral && referralFacility && { referralFacility }),
      ...(isReferral && referralPoli && { referralPoli }),
      ...(isReferral && referralReason.trim() && { referralReason: referralReason.trim() }),
      ...(notes.trim() && { notes: notes.trim() }),
      ...(bloodPressure.trim() && { bloodPressure: bloodPressure.trim() }),
      ...(weight && Number(weight) > 0 && { weight: Number(weight) }),
      ...(height && Number(height) > 0 && { height: Number(height) }),
      ...(temperature &&
        Number(temperature) > 0 && { temperature: Number(temperature) }),
    });
  };

  const addRxItem = () => {
    setRxItems((prev) => [
      ...prev,
      { medicineId: '', quantity: 10, dosage: '3x1 sesudah makan', notes: '' },
    ]);
  };

  const removeRxItem = (idx: number) => {
    setRxItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateRxItem = <K extends keyof DraftPrescriptionItem>(
    idx: number,
    key: K,
    val: DraftPrescriptionItem[K]
  ) => {
    setRxItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    );
  };

  const handleStep2Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdRecordId) {
      toast.error('Simpan rekam medis terlebih dahulu.');
      return;
    }
    if (rxItems.length === 0) {
      toast.error('Tambahkan minimal 1 obat atau pilih Selesai Tanpa Resep.');
      return;
    }

    const chosenIds = new Set<string>();
    for (const item of rxItems) {
      if (!item.medicineId) {
        toast.error('Pilih nama obat untuk semua baris resep.');
        return;
      }
      if (chosenIds.has(item.medicineId)) {
        toast.error('Terdapat obat yang sama lebih dari satu baris. Gabungkan jumlahnya.');
        return;
      }
      chosenIds.add(item.medicineId);
      if (!item.quantity || item.quantity < 1) {
        toast.error('Jumlah obat minimal 1.');
        return;
      }
      if (item.dosage.trim().length < 3) {
        toast.error('Aturan pakai obat minimal 3 karakter.');
        return;
      }
    }

    createRxMutation.mutate({
      medicalRecordId: createdRecordId,
      ...(rxNotes.trim() && { notes: rxNotes.trim() }),
      items: rxItems.map((i) => ({
        medicineId: i.medicineId,
        quantity: Number(i.quantity),
        dosage: i.dosage.trim(),
        ...(i.notes.trim() && { notes: i.notes.trim() }),
      })),
    });
  };

  if (appointmentQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-5 h-96" />
          <Skeleton className="lg:col-span-7 h-96" />
        </div>
      </div>
    );
  }

  const appointment = appointmentQuery.data;
  if (!appointment) {
    return (
      <EmptyState
        icon={Stethoscope}
        title="Janji temu tidak ditemukan"
        description="Data antrian konsultasi tidak tersedia."
      />
    );
  }

  const patient = patientQuery.data;
  const records = recordsQuery.data ?? [];
  const visibleRecords = showAllHistory ? records : records.slice(0, 3);
  const existingPrescription = appointment.medicalRecord?.prescription;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Ruang Konsultasi — Antrian #${String(appointment.queueNumber).padStart(2, '0')}`}
        description={`${appointment.patient.user.name} (${appointment.patient.medicalRecordNo}) • ${formatDateTime(appointment.date)}`}
        backTo="/appointments"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {appointment.isBpjs && <Badge variant="success">BPJS JKN</Badge>}
            {appointment.poli && <Badge variant="outline">{appointment.poli.name}</Badge>}
            <AppointmentStatusBadge status={appointment.status} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Patient Info, Allergy Warning, Medical History */}
        <div className="lg:col-span-5 space-y-4">
          {patient?.allergies && (
            <div className="flex items-start gap-3 rounded-2xl border-2 border-rose-400 bg-rose-50 p-4 text-rose-950 shadow-sm">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-extrabold uppercase tracking-wide text-rose-700">
                  Peringatan Alergi
                </p>
                <p className="text-sm font-semibold mt-0.5">{patient.allergies}</p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Profil Pasien &amp; Keluhan
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {appointment.patient.user.name}
                  </h3>
                  <p className="font-mono text-xs text-slate-500">
                    No. RM: {appointment.patient.medicalRecordNo}
                  </p>
                </div>
                {patient && <GenderBadge gender={patient.gender} />}
              </div>

              {patient && (
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <p className="text-slate-400">Usia</p>
                    <p className="font-bold text-slate-900">
                      {calculateAge(patient.dateOfBirth)} thn
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Gol. Darah</p>
                    <p className="font-bold text-slate-900">
                      {patient.bloodType || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Telepon</p>
                    <p className="font-bold text-slate-900 truncate">
                      {patient.user.phone || '-'}
                    </p>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  Keluhan Kunjungan Saat Ini
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {appointment.complaint || 'Tidak ada keluhan tertulis'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-600" />
                Riwayat Rekam Medis ({records.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {recordsQuery.isLoading ? (
                <Skeleton className="h-28 w-full" />
              ) : records.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">
                  Belum ada riwayat rekam medis sebelumnya.
                </p>
              ) : (
                <>
                  {visibleRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-slate-200 p-3.5 space-y-2 text-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-slate-900">{rec.diagnosis}</p>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatDateTime(rec.createdAt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                        {rec.bloodPressure && <span>TD: {rec.bloodPressure}</span>}
                        {rec.temperature && <span>Suhu: {rec.temperature}°C</span>}
                        {rec.weight && <span>BB: {rec.weight}kg</span>}
                      </div>
                      {rec.prescription && (
                        <div className="pt-1 flex flex-wrap gap-1">
                          {rec.prescription.items.map((it, idx) => (
                            <Badge
                              key={idx}
                              variant="outline"
                              className="text-[11px]"
                            >
                              {it.medicine.name} ({it.quantity})
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {records.length > 3 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => setShowAllHistory((v) => !v)}
                    >
                      {showAllHistory ? (
                        <>
                          <ChevronUp className="h-4 w-4" />
                          Tampilkan Lebih Sedikit
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-4 w-4" />
                          Lihat Semua ({records.length}) Riwayat
                        </>
                      )}
                    </Button>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT PANEL: 2-Step Guided Flow */}
        <div className="lg:col-span-7 space-y-4">
          {/* Stepper Header */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={`rounded-xl border p-3.5 flex items-center gap-3 ${
                step === 1
                  ? 'border-cyan-500 bg-cyan-50/70'
                  : 'border-emerald-200 bg-emerald-50/60'
              }`}
            >
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                  step === 1
                    ? 'bg-cyan-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {step > 1 ? <CheckCircle2 className="h-4 w-4" /> : '1'}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Langkah 1: Tanda Vital &amp; Diagnosis
                </p>
                <p className="text-[11px] text-slate-500">
                  {createdRecordId ? 'Sudah tersimpan' : 'Pemeriksaan fisik & diagnosis'}
                </p>
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 flex items-center gap-3 ${
                step === 2
                  ? 'border-cyan-500 bg-cyan-50/70'
                  : 'border-slate-200 bg-white opacity-70'
              }`}
            >
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                  step === 2
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                2
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Langkah 2: Resep Elektronik
                </p>
                <p className="text-[11px] text-slate-500">
                  Pilih obat &amp; kirim ke apoteker
                </p>
              </div>
            </div>
          </div>

          {step === 1 && !createdRecordId && (
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>Input Tanda Vital &amp; Diagnosis</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleStep1Submit} className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1">
                        <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
                        Tekanan Darah
                      </Label>
                      <Input
                        placeholder="120/80"
                        value={bloodPressure}
                        onChange={(e) => setBloodPressure(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1">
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
                    <div className="space-y-1.5">
                      <Label>Berat Badan (kg)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="65"
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Tinggi Badan (cm)</Label>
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
                    <Alert variant="info" className="py-2.5 px-4">
                      <Activity className="h-4 w-4 text-cyan-600 shrink-0" />
                      <div className="text-xs">
                        Indeks Massa Tubuh (IMT) otomatis:{' '}
                        <strong className="tabular-nums">{bmi.bmi}</strong> —{' '}
                        <strong>{bmi.label}</strong>
                      </div>
                    </Alert>
                  )}

                  {/* Kode ICD-10 (SATUSEHAT & BPJS PCare) */}
                  <div className="space-y-1.5 relative">
                    <Label>Cari Kode Diagnosis ICD-10 (SATUSEHAT &amp; PCare)</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        className="pl-9"
                        placeholder="Ketik kode atau nama penyakit (misal: J06, ISPA, Hipertensi, Diabetes)..."
                        value={icdSearch}
                        onFocus={() => setShowIcdDropdown(true)}
                        onBlur={() => setTimeout(() => setShowIcdDropdown(false), 180)}
                        onChange={(e) => {
                          setIcdSearch(e.target.value);
                          setShowIcdDropdown(true);
                        }}
                      />
                    </div>
                    {icd10Code && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-cyan-50/70 px-3 py-2 text-xs">
                        <div>
                          <Badge variant="indigo" className="font-mono mr-2">
                            {icd10Code}
                          </Badge>
                          <span className="font-medium text-cyan-950">{icd10Display}</span>
                        </div>
                        <button
                          type="button"
                          className="text-slate-500 hover:text-rose-600 font-medium cursor-pointer"
                          onClick={() => {
                            setIcd10Code('');
                            setIcd10Display('');
                          }}
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                    {showIcdDropdown && (icdQuery.data?.length ?? 0) > 0 && (
                      <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg p-1">
                        {(icdQuery.data ?? []).map((item) => (
                          <button
                            key={item.code}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setIcd10Code(item.code);
                              setIcd10Display(item.display);
                              setDiagnosis(
                                item.indonesian
                                  ? `${item.indonesian} (${item.code})`
                                  : `${item.display} (${item.code})`
                              );
                              setIcdSearch('');
                              setShowIcdDropdown(false);
                            }}
                            className="w-full text-left rounded-lg px-3 py-2 text-xs hover:bg-cyan-50 flex items-start justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <p className="font-semibold text-slate-900">
                                {item.indonesian || item.display}
                              </p>
                              <p className="text-[11px] text-slate-500">{item.display}</p>
                            </div>
                            <Badge variant="outline" className="font-mono shrink-0">
                              {item.code}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label>Diagnosis Utama *</Label>
                    <Input
                      placeholder="Contoh: Infeksi Saluran Pernapasan Atas (ISPA)"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      required
                    />
                  </div>

                  {/* Status Pulang & Rujukan PCare FKTP */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div className="space-y-1.5">
                      <Label>Status Pulang / Tindak Lanjut (PCare FKTP)</Label>
                      <Select value={dischargeStatus} onValueChange={setDischargeStatus}>
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(pcareRefQuery.data?.dischargeStatuses ?? [
                            { code: '3', label: 'Berobat Jalan (Selesai di FKTP)' },
                            { code: '4', label: 'Rujuk Vertikal (Ke Rumah Sakit / FKRTL)' },
                            { code: '6', label: 'Rujuk Horizontal (Ke FKTP Lain)' },
                            { code: '2', label: 'Pulang Atas Permintaan Sendiri' },
                          ]).map((st) => (
                            <SelectItem key={st.code} value={st.code}>
                              [{st.code}] {st.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {(dischargeStatus === '4' || dischargeStatus === '6') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Faskes Rujukan Tujuan</Label>
                          <Select value={referralFacility} onValueChange={setReferralFacility}>
                            <SelectTrigger className="bg-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(pcareRefQuery.data?.referralFacilities ?? []).map((f) => (
                                <SelectItem key={f.code} value={f.code}>
                                  {f.name} ({f.code})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Poli Spesialis Tujuan</Label>
                          <Select value={referralPoli} onValueChange={setReferralPoli}>
                            <SelectTrigger className="bg-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(pcareRefQuery.data?.referralPolis ?? []).map((p) => (
                                <SelectItem key={p.code} value={p.code}>
                                  {p.name} ({p.code})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5 sm:col-span-2">
                          <Label className="text-xs">Catatan Alasan Rujukan (TACC)</Label>
                          <Input
                            className="bg-white"
                            placeholder="Indikasi medis / alasan rujukan ke RS..."
                            value={referralReason}
                            onChange={(e) => setReferralReason(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label>Catatan Pemeriksaan &amp; Anjuran</Label>
                    <Textarea
                      rows={3}
                      placeholder="Catatan tambahan pemeriksaan fisik, edukasi pasien, atau anjuran kontrol..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="submit"
                      size="lg"
                      disabled={createRecordMutation.isPending}
                    >
                      {createRecordMutation.isPending
                        ? 'Menyimpan Rekam Medis...'
                        : 'Simpan Rekam Medis & Lanjut ke Resep'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {step === 2 && createdRecordId && (
            <Card>
              <CardHeader className="border-b border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Pill className="h-5 w-5 text-cyan-600" />
                      Builder Resep Obat Elektronik
                    </CardTitle>
                    {appointment.medicalRecord && (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <p className="text-xs text-emerald-700 font-medium">
                          Diagnosis tercatat: {appointment.medicalRecord.diagnosis}
                        </p>
                        {appointment.medicalRecord.icd10Code && (
                          <Badge variant="indigo" className="text-[10px] font-mono">
                            {appointment.medicalRecord.icd10Code}
                          </Badge>
                        )}
                        {appointment.medicalRecord.satusehatConditionId ? (
                          <Badge variant="default" className="text-[10px]">
                            SATUSEHAT OK
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[11px]"
                            disabled={syncRecordSatusehatMutation.isPending}
                            onClick={() => syncRecordSatusehatMutation.mutate(createdRecordId)}
                          >
                            <RefreshCw className="h-3 w-3" />
                            Sync SATUSEHAT
                          </Button>
                        )}
                        {appointment.isBpjs &&
                          (appointment.pcareVisitNo ? (
                            <Badge variant="success" className="text-[10px] font-mono">
                              PCare #{appointment.pcareVisitNo}
                            </Badge>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[11px]"
                              disabled={syncKunjunganPcareMutation.isPending}
                              onClick={() => syncKunjunganPcareMutation.mutate(createdRecordId)}
                            >
                              <RefreshCw className="h-3 w-3" />
                              Kirim Kunjungan PCare
                            </Button>
                          ))}
                      </div>
                    )}
                  </div>
                  {existingPrescription && (
                    <PrescriptionStatusBadge status={existingPrescription.status} />
                  )}
                </div>
              </CardHeader>

              <CardContent className="p-6">
                {existingPrescription ? (
                  <div className="space-y-4">
                    <Alert variant="success">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <div>
                        Resep untuk pemeriksaan ini sudah dikirim ke farmasi. Anda
                        dapat memantau atau mengubahnya (selama status masih
                        Menunggu) di halaman Antrian Resep.
                      </div>
                    </Alert>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => navigate('/appointments')}
                      >
                        Kembali ke Antrian
                      </Button>
                      <Button onClick={() => navigate('/prescriptions')}>
                        Buka Antrian Resep
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleStep2Submit} className="space-y-5">
                    <div className="space-y-3">
                      {rxItems.map((item, idx) => {
                        const med = medicineMap.get(item.medicineId);
                        const overStock = med && item.quantity > med.stock;

                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Obat #{idx + 1}
                              </span>
                              {rxItems.length > 1 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-rose-600 hover:bg-rose-50"
                                  onClick={() => removeRxItem(idx)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Hapus
                                </Button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                              <div className="sm:col-span-8 space-y-1.5">
                                <Label>Pilih Obat *</Label>
                                <Select
                                  value={item.medicineId}
                                  onValueChange={(val) =>
                                    updateRxItem(idx, 'medicineId', val)
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Pilih obat dari inventaris..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {medicines.map((m) => (
                                      <SelectItem key={m.id} value={m.id}>
                                        {m.name} — Stok: {m.stock} {m.unit} (
                                        {formatRupiah(m.price)})
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="sm:col-span-4 space-y-1.5">
                                <Label>
                                  Jumlah {med ? `(${med.unit})` : ''} *
                                </Label>
                                <Input
                                  type="number"
                                  min={1}
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateRxItem(
                                      idx,
                                      'quantity',
                                      Math.max(1, Number(e.target.value))
                                    )
                                  }
                                />
                              </div>
                            </div>

                            {overStock && (
                              <p className="text-xs font-semibold text-amber-700">
                                Perhatian: Jumlah diminta ({item.quantity}) melebihi
                                stok saat ini ({med.stock} {med.unit}).
                              </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label>Aturan Pakai / Dosis *</Label>
                                <Input
                                  value={item.dosage}
                                  onChange={(e) =>
                                    updateRxItem(idx, 'dosage', e.target.value)
                                  }
                                  placeholder="Contoh: 3x1 sesudah makan"
                                />
                                <div className="flex flex-wrap gap-1 pt-1">
                                  {DOSAGE_PRESETS.map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() =>
                                        updateRxItem(idx, 'dosage', preset)
                                      }
                                      className={`rounded-md border px-2 py-0.5 text-[11px] cursor-pointer transition-colors ${
                                        item.dosage === preset
                                          ? 'border-cyan-500 bg-cyan-50 text-cyan-800 font-semibold'
                                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <Label>Catatan Item (Opsional)</Label>
                                <Input
                                  value={item.notes}
                                  onChange={(e) =>
                                    updateRxItem(idx, 'notes', e.target.value)
                                  }
                                  placeholder="Misal: habiskan, bila demam saja"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={addRxItem}
                      className="w-full border-dashed"
                    >
                      <Plus className="h-4 w-4" />
                      Tambah Baris Obat
                    </Button>

                    <div className="space-y-1.5">
                      <Label>Catatan Umum Resep untuk Apoteker (Opsional)</Label>
                      <Textarea
                        rows={2}
                        value={rxNotes}
                        onChange={(e) => setRxNotes(e.target.value)}
                        placeholder="Catatan khusus peracikan atau instruksi pasien..."
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-900 px-5 py-4 text-white">
                      <div>
                        <p className="text-xs text-slate-300">
                          Estimasi Total Biaya Obat
                        </p>
                        <p className="text-xl font-bold tabular-nums">
                          {formatRupiah(estimatedRxTotal)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            toast.success('Konsultasi selesai tanpa resep obat.');
                            navigate('/appointments');
                          }}
                        >
                          Selesai Tanpa Resep
                        </Button>
                        <Button
                          type="submit"
                          disabled={createRxMutation.isPending}
                          className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
                        >
                          <Send className="h-4 w-4" />
                          {createRxMutation.isPending
                            ? 'Mengirim...'
                            : 'Kirim Resep ke Farmasi'}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
