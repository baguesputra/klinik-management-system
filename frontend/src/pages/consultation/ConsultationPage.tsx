import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CopyCheck,
  HeartPulse,
  Megaphone,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Stethoscope,
  Thermometer,
  Trash2,
  Wind,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { clinicalTemplatesApi } from '@/api/clinicalTemplates.api';
import { doctorsApi } from '@/api/doctors.api';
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
  formatTime,
  getLocalDateKey,
} from '@/lib/format';
import type { ClinicalTemplate, Medicine } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  AppointmentStatusBadge,
  GenderBadge,
  PrescriptionStatusBadge,
} from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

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

const QTY_CHIPS = [5, 10, 15, 20, 30];

const OBJECTIVE_CHIPS = [
  'KU baik, sadar penuh (CM), tdk anemis/ikterik',
  'Faring hiperemis ringan, tonsil T1-T1 tenang',
  'Suara napas vesikuler +/+, ronkhi -/-, wheezing -/-',
  'Abdomen supel, nyeri tekan epigastrium (+)',
];

const PLAN_CHIPS = [
  'Edukasi istirahat cukup & perbanyak minum air hangat',
  'Diet rendah garam & kontrol tensi berkala',
  'Hindari makanan pedas, asam, kopi & makan teratur',
  'Kontrol ulang bila keluhan memberat atau >3 hari',
];

function MedicineCombobox({
  medicines,
  selectedId,
  onSelect,
}: {
  medicines: Medicine[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selectedMed = useMemo(
    () => medicines.find((m) => m.id === selectedId) ?? null,
    [medicines, selectedId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return medicines.slice(0, 15);
    return medicines
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.genericName ?? '').toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [medicines, query]);

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
        <Input
          className="pl-8 bg-white text-sm"
          placeholder="Ketik nama obat atau zat aktif..."
          value={open ? query : selectedMed ? `${selectedMed.name} (${selectedMed.unit})` : query}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
        />
      </div>

      {open && (
        <div className="absolute z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl p-1">
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">
              Obat tidak ditemukan di inventaris aktif.
            </p>
          ) : (
            filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(m.id);
                  setQuery('');
                  setOpen(false);
                }}
                className={`w-full text-left rounded-lg px-3 py-2 text-xs hover:bg-cyan-50 flex items-center justify-between gap-2 cursor-pointer ${
                  m.id === selectedId ? 'bg-cyan-50/80 font-semibold' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-slate-900 font-semibold truncate">{m.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {m.genericName || m.category} • {formatRupiah(m.price)}/{m.unit}
                  </p>
                </div>
                <Badge
                  variant={m.stock <= m.minStock ? 'warning' : 'outline'}
                  className="shrink-0 tabular-nums text-[10px]"
                >
                  Stok: {m.stock}
                </Badge>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function ConsultationPage() {
  const { appointmentId: routeAppointmentId } = useParams<{ appointmentId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = getLocalDateKey();

  const [selectedAptId, setSelectedAptId] = useState<string | null>(
    routeAppointmentId ?? null
  );
  const [queueCollapsed, setQueueCollapsed] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);

  // Vitals + SOAP + ICD-10 + PCare
  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [temperature, setTemperature] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [plan, setPlan] = useState('');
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

  // Unified Prescription state on same screen
  const [includePrescription, setIncludePrescription] = useState(true);
  const [rxNotes, setRxNotes] = useState('');
  const [rxItems, setRxItems] = useState<DraftPrescriptionItem[]>([
    { medicineId: '', quantity: 10, dosage: '3x1 sesudah makan', notes: '' },
  ]);

  // Save custom template dialog
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('Umum');

  // Doctor profile + today's queue
  const myDoctorQuery = useQuery({
    queryKey: ['doctor-me'],
    queryFn: doctorsApi.getMe,
  });

  const todayQueueQuery = useQuery({
    queryKey: ['cockpit-today-queue', today, myDoctorQuery.data?.id],
    queryFn: () =>
      appointmentsApi.getAll({
        date: today,
        doctorId: myDoctorQuery.data!.id,
        limit: 50,
      }),
    enabled: Boolean(myDoctorQuery.data?.id),
    refetchInterval: 15_000,
  });

  const todayQueue = useMemo(
    () =>
      (todayQueueQuery.data?.data ?? []).filter((a) => a.status !== 'DIBATALKAN'),
    [todayQueueQuery.data]
  );

  // Sync URL param changes
  useEffect(() => {
    if (routeAppointmentId) {
      setSelectedAptId(routeAppointmentId);
    }
  }, [routeAppointmentId]);

  // Auto-select first active patient in /doctor-workbench
  useEffect(() => {
    if (selectedAptId || todayQueue.length === 0) return;
    const called = todayQueue.find((a) => a.status === 'DIPANGGIL');
    const waiting = todayQueue.find((a) => a.status === 'MENUNGGU');
    const first = called ?? waiting ?? todayQueue[0];
    if (first) setSelectedAptId(first.id);
  }, [selectedAptId, todayQueue]);

  const activeAppointmentId = selectedAptId;

  const appointmentQuery = useQuery({
    queryKey: ['consultation-appointment', activeAppointmentId],
    queryFn: () => appointmentsApi.getById(activeAppointmentId!),
    enabled: Boolean(activeAppointmentId),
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
    queryFn: () => medicinesApi.getAll({ limit: 150, isActive: 'true' }),
  });

  const templatesQuery = useQuery({
    queryKey: ['clinical-templates'],
    queryFn: () => clinicalTemplatesApi.getAll(),
  });

  const icdQuery = useQuery({
    queryKey: ['icd10-search', debouncedIcdSearch],
    queryFn: () => integrationsApi.searchIcd10(debouncedIcdSearch, 12),
  });

  const pcareRefQuery = useQuery({
    queryKey: ['pcare-references'],
    queryFn: integrationsApi.getPcareReferences,
  });

  // Auto-reset & prefill TTV/keluhan dari Triage Perawat saat pasien aktif berganti
  useEffect(() => {
    const apt = appointmentQuery.data;
    if (!apt) return;

    if (apt.medicalRecord) {
      const mr = apt.medicalRecord;
      setBloodPressure(mr.bloodPressure ?? '');
      setHeartRate(mr.heartRate ? String(mr.heartRate) : '');
      setRespiratoryRate(mr.respiratoryRate ? String(mr.respiratoryRate) : '');
      setTemperature(mr.temperature ? String(mr.temperature) : '');
      setSpo2(mr.spo2 ? String(mr.spo2) : '');
      setWeight(mr.weight ? String(mr.weight) : '');
      setHeight(mr.height ? String(mr.height) : '');
      setSubjective(mr.subjective ?? apt.complaint ?? '');
      setObjective(mr.objective ?? '');
      setPlan(mr.plan ?? '');
      setDiagnosis(mr.diagnosis ?? '');
      setIcd10Code(mr.icd10Code ?? '');
      setIcd10Display(mr.icd10Display ?? '');
      setDischargeStatus(mr.dischargeStatus ?? '3');
      setNotes('');
    } else {
      const t = apt.triage;
      setBloodPressure(t?.bloodPressure ?? '');
      setHeartRate(t?.heartRate ? String(t.heartRate) : '');
      setRespiratoryRate(t?.respiratoryRate ? String(t.respiratoryRate) : '');
      setTemperature(t?.temperature ? String(t.temperature) : '');
      setSpo2(t?.spo2 ? String(t.spo2) : '');
      setWeight(t?.weight ? String(t.weight) : '');
      setHeight(t?.height ? String(t.height) : '');
      setSubjective(t?.chiefComplaint ?? apt.complaint ?? '');
      setObjective('');
      setPlan('');
      setDiagnosis('');
      setIcd10Code('');
      setIcd10Display('');
      setDischargeStatus('3');
      setReferralReason('');
      setNotes(t?.triageNotes ? `Catatan Triage: ${t.triageNotes}` : '');
      setIncludePrescription(true);
      setRxNotes('');
      setRxItems([{ medicineId: '', quantity: 10, dosage: '3x1 sesudah makan', notes: '' }]);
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
    if (!includePrescription) return 0;
    return rxItems.reduce((sum, item) => {
      const med = medicineMap.get(item.medicineId);
      if (!med) return sum;
      return sum + Number(med.price) * (item.quantity || 0);
    }, 0);
  }, [rxItems, medicineMap, includePrescription]);

  // ── Mutations ─────────────────────────────────────────
  const callMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.updateStatus(id, {
        status: 'DIPANGGIL',
        callTarget: 'POLI',
      }),
    onSuccess: (apt) => {
      toast.success(`Antrean #${String(apt.queueNumber).padStart(2, '0')} (${apt.patient.user.name}) dipanggil.`);
      setSelectedAptId(apt.id);
      queryClient.invalidateQueries({ queryKey: ['cockpit-today-queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const recallMutation = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.recall(id, { callTarget: 'POLI' }),
    onSuccess: (apt) => {
      toast.success(
        `Panggilan ulang #${String(apt.queueNumber).padStart(2, '0')} (${apt.patient.user.name}) dikirim ke TV Antrean.`
      );
      queryClient.invalidateQueries({ queryKey: ['cockpit-today-queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const saveAllMutation = useMutation({
    mutationFn: async ({ goNext }: { goNext: boolean }) => {
      if (!activeAppointmentId || !patientId) {
        throw new Error('Data kunjungan tidak valid');
      }

      const existingRecordId = appointmentQuery.data?.medicalRecord?.id;
      let recordId = existingRecordId;

      if (!recordId) {
        const isReferral = dischargeStatus === '4' || dischargeStatus === '6';
        const combinedNotes = [
          notes.trim(),
          plan.trim() ? `Rencana: ${plan.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' | ');

        const createdRecord = await patientsApi.createMedicalRecord(patientId, {
          appointmentId: activeAppointmentId,
          diagnosis: diagnosis.trim(),
          ...(subjective.trim() && { subjective: subjective.trim() }),
          ...(objective.trim() && { objective: objective.trim() }),
          ...(plan.trim() && { plan: plan.trim() }),
          ...(icd10Code.trim() && { icd10Code: icd10Code.trim() }),
          ...(icd10Display.trim() && { icd10Display: icd10Display.trim() }),
          dischargeStatus,
          ...(isReferral && referralFacility && { referralFacility }),
          ...(isReferral && referralPoli && { referralPoli }),
          ...(isReferral && referralReason.trim() && { referralReason: referralReason.trim() }),
          ...(combinedNotes && { notes: combinedNotes }),
          ...(bloodPressure.trim() && { bloodPressure: bloodPressure.trim() }),
          ...(heartRate && Number(heartRate) > 0 && { heartRate: Number(heartRate) }),
          ...(respiratoryRate &&
            Number(respiratoryRate) > 0 && { respiratoryRate: Number(respiratoryRate) }),
          ...(spo2 && Number(spo2) > 0 && { spo2: Number(spo2) }),
          ...(weight && Number(weight) > 0 && { weight: Number(weight) }),
          ...(height && Number(height) > 0 && { height: Number(height) }),
          ...(temperature && Number(temperature) > 0 && { temperature: Number(temperature) }),
        });
        recordId = createdRecord.id;
      }

      if (includePrescription && recordId && !appointmentQuery.data?.medicalRecord?.prescription) {
        const filledItems = rxItems.filter((it) => it.medicineId);
        if (filledItems.length > 0) {
          await prescriptionsApi.create({
            medicalRecordId: recordId,
            ...(rxNotes.trim() && { notes: rxNotes.trim() }),
            items: filledItems.map((i) => ({
              medicineId: i.medicineId,
              quantity: i.quantity,
              dosage: i.dosage.trim(),
              ...(i.notes.trim() && { notes: i.notes.trim() }),
            })),
          });
        }
      }

      return { recordId, goNext, aptId: activeAppointmentId };
    },
    onSuccess: async ({ goNext, aptId }) => {
      toast.success(
        includePrescription && rxItems.some((i) => i.medicineId)
          ? 'Rekam medis & resep berhasil disimpan ke farmasi!'
          : 'Rekam medis pemeriksaan berhasil disimpan!'
      );
      queryClient.invalidateQueries({ queryKey: ['consultation-appointment', aptId] });
      queryClient.invalidateQueries({ queryKey: ['consultation-records', patientId] });
      queryClient.invalidateQueries({ queryKey: ['cockpit-today-queue'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });

      if (goNext) {
        const nextWaiting = todayQueue.find(
          (a) => a.id !== aptId && (a.status === 'MENUNGGU' || a.status === 'DIPANGGIL')
        );
        if (nextWaiting) {
          if (nextWaiting.status === 'MENUNGGU') {
            try {
              await appointmentsApi.updateStatus(nextWaiting.id, {
                status: 'DIPANGGIL',
                callTarget: 'POLI',
              });
            } catch {
              // Abaikan error panggil, tetap buka antrean berikutnya
            }
          }
          setSelectedAptId(nextWaiting.id);
          if (routeAppointmentId) {
            navigate(`/consultation/${nextWaiting.id}`, { replace: true });
          }
        } else {
          toast.info('Semua antrean pasien Anda hari ini sudah selesai diperiksa!');
        }
      }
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
      queryClient.invalidateQueries({ queryKey: ['consultation-appointment', activeAppointmentId] });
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
      queryClient.invalidateQueries({ queryKey: ['consultation-appointment', activeAppointmentId] });
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const saveTemplateMutation = useMutation({
    mutationFn: () =>
      clinicalTemplatesApi.create({
        name: tplName.trim(),
        category: tplCategory.trim() || 'Umum',
        icd10Code: icd10Code.trim() || undefined,
        icd10Display: icd10Display.trim() || undefined,
        diagnosis: diagnosis.trim(),
        subjective: subjective.trim() || undefined,
        objective: objective.trim() || undefined,
        plan: plan.trim() || undefined,
        notes: notes.trim() || undefined,
        dischargeStatus,
        items: (includePrescription ? rxItems : [])
          .filter((i) => i.medicineId)
          .map((i) => ({
            medicineId: i.medicineId,
            quantity: i.quantity,
            dosage: i.dosage.trim() || '3x1 sesudah makan',
            notes: i.notes.trim() || null,
          })),
      }),
    onSuccess: () => {
      toast.success('Template pribadi berhasil disimpan untuk dipakai berulang!');
      setSaveTemplateOpen(false);
      setTplName('');
      queryClient.invalidateQueries({ queryKey: ['clinical-templates'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: clinicalTemplatesApi.remove,
    onSuccess: () => {
      toast.success('Template dihapus.');
      queryClient.invalidateQueries({ queryKey: ['clinical-templates'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  // ── Helpers ───────────────────────────────────────────
  const applyTemplate = (tpl: ClinicalTemplate) => {
    if (tpl.icd10Code) setIcd10Code(tpl.icd10Code);
    if (tpl.icd10Display) setIcd10Display(tpl.icd10Display);
    setDiagnosis(tpl.diagnosis);
    if (tpl.subjective && !subjective.trim()) setSubjective(tpl.subjective);
    if (tpl.objective) setObjective(tpl.objective);
    if (tpl.plan) setPlan(tpl.plan);
    if (tpl.notes) setNotes(tpl.notes);
    if (tpl.dischargeStatus) setDischargeStatus(tpl.dischargeStatus);

    if (Array.isArray(tpl.items) && tpl.items.length > 0) {
      setIncludePrescription(true);
      setRxItems(
        tpl.items.map((it) => ({
          medicineId: it.medicineId,
          quantity: it.quantity || 10,
          dosage: it.dosage || '3x1 sesudah makan',
          notes: it.notes ?? '',
        }))
      );
    }
    toast.success(`Template "${tpl.name}" diterapkan!`);
  };

  const copyLastPrescription = () => {
    const records = recordsQuery.data ?? [];
    const lastWithRx = records.find((r) => r.prescription && r.prescription.items.length > 0);
    if (!lastWithRx?.prescription) {
      toast.info('Pasien belum memiliki riwayat resep sebelumnya.');
      return;
    }

    const mapped: DraftPrescriptionItem[] = [];
    for (const item of lastWithRx.prescription.items) {
      const matchedMed = medicines.find(
        (m) => m.name.toLowerCase() === item.medicine.name.toLowerCase()
      );
      if (matchedMed) {
        mapped.push({
          medicineId: matchedMed.id,
          quantity: item.quantity,
          dosage: item.dosage,
          notes: item.notes ?? '',
        });
      }
    }

    if (mapped.length === 0) {
      toast.error('Obat pada resep terdahulu tidak ditemukan di stok aktif.');
      return;
    }

    setIncludePrescription(true);
    setRxItems(mapped);
    if (!diagnosis && lastWithRx.diagnosis) setDiagnosis(lastWithRx.diagnosis);
    if (!icd10Code && lastWithRx.icd10Code) {
      setIcd10Code(lastWithRx.icd10Code);
      setIcd10Display(lastWithRx.icd10Display ?? '');
    }
    toast.success(`Menyalin ${mapped.length} obat dari kunjungan terakhir!`);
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

  const validateAndSubmit = (goNext: boolean) => {
    const appointment = appointmentQuery.data;
    if (!appointment) return;

    if (!appointment.medicalRecord && diagnosis.trim().length < 3) {
      toast.error('Diagnosis utama minimal 3 karakter.');
      return;
    }

    if (includePrescription && !appointment.medicalRecord?.prescription) {
      const filled = rxItems.filter((it) => it.medicineId);
      if (filled.length === 0) {
        toast.error('Pilih minimal 1 obat atau matikan toggle "Sertakan Resep Elektronik".');
        return;
      }
      const chosenIds = new Set<string>();
      for (const item of filled) {
        if (chosenIds.has(item.medicineId)) {
          toast.error('Terdapat obat yang sama lebih dari satu baris.');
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
    }

    saveAllMutation.mutate({ goNext });
  };

  const appointment = appointmentQuery.data;
  const patient = patientQuery.data;
  const records = recordsQuery.data ?? [];
  const visibleRecords = showAllHistory ? records : records.slice(0, 3);
  const existingRecord = appointment?.medicalRecord;
  const existingPrescription = existingRecord?.prescription;
  const nextWaitingInQueue = todayQueue.find(
    (a) => a.id !== activeAppointmentId && a.status === 'MENUNGGU'
  );

  return (
    <div
      className="space-y-5"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && appointment && !existingPrescription) {
          e.preventDefault();
          validateAndSubmit(true);
        }
      }}
    >
      <PageHeader
        title="Cockpit Pemeriksaan Dokter (1-Layar)"
        description={
          appointment
            ? `Antrean #${String(appointment.queueNumber).padStart(2, '0')} — ${appointment.patient.user.name} (${appointment.patient.medicalRecordNo})`
            : 'Kelola antrean pasien hari ini, TTV Triage, SOAP, ICD-10, Template Kasus & Resep dalam satu layar.'
        }
        backTo="/appointments"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setQueueCollapsed((v) => !v)}
            >
              {queueCollapsed ? (
                <>
                  <ChevronRight className="h-4 w-4" />
                  Tampilkan Antrean ({todayQueue.length})
                </>
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4" />
                  Ciutkan Panel Kiri
                </>
              )}
            </Button>
            {nextWaitingInQueue && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={callMutation.isPending}
                onClick={() => callMutation.mutate(nextWaitingInQueue.id)}
              >
                <Megaphone className="h-3.5 w-3.5" />
                Panggil #{String(nextWaitingInQueue.queueNumber).padStart(2, '0')}
              </Button>
            )}
            {appointment?.status === 'DIPANGGIL' && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={recallMutation.isPending}
                onClick={() => recallMutation.mutate(appointment.id)}
              >
                <Megaphone className="h-3.5 w-3.5" />
                Panggil Ulang
              </Button>
            )}
            {appointment?.isBpjs && <Badge variant="success">BPJS JKN</Badge>}
            {appointment?.poli && <Badge variant="outline">{appointment.poli.name}</Badge>}
            {appointment && <AppointmentStatusBadge status={appointment.status} />}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL: Antrean Hari Ini + Profil Pasien & Riwayat */}
        {!queueCollapsed && (
          <div className="lg:col-span-4 space-y-4">
            {/* Antrean Poli Hari Ini */}
            <Card>
              <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold">
                  Antrean Hari Ini ({todayQueue.length})
                </CardTitle>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2"
                  onClick={() => todayQueueQuery.refetch()}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${todayQueueQuery.isFetching ? 'animate-spin' : ''}`}
                  />
                </Button>
              </CardHeader>
              <CardContent className="p-2.5 space-y-1.5 max-h-64 overflow-y-auto">
                {todayQueueQuery.isLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : todayQueue.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    Belum ada antrean untuk Anda hari ini.
                  </p>
                ) : (
                  todayQueue.map((apt) => {
                    const active = apt.id === activeAppointmentId;
                    return (
                      <button
                        key={apt.id}
                        type="button"
                        onClick={() => setSelectedAptId(apt.id)}
                        className={`w-full text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                          active
                            ? 'border-cyan-500 bg-cyan-50/70 ring-1 ring-cyan-500/30'
                            : 'border-slate-200/80 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs font-bold text-cyan-800 bg-white border border-cyan-200 px-1.5 py-0.5 rounded">
                              #{String(apt.queueNumber).padStart(2, '0')}
                            </span>
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {apt.patient.user.name}
                            </span>
                          </div>
                          <AppointmentStatusBadge status={apt.status} />
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="text-slate-500">{formatTime(apt.date)}</span>
                          {apt.triage ? (
                            <Badge variant="success" className="text-[10px] py-0">
                              TTV: {apt.triage.bloodPressure || '-'}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] py-0 text-slate-400">
                              Belum Triage
                            </Badge>
                          )}
                          {apt.isBpjs && (
                            <Badge variant="indigo" className="text-[10px] py-0">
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

            {/* Profil Pasien + Alergi */}
            {patient && (
              <>
                {patient.allergies && (
                  <div className="flex items-start gap-3 rounded-2xl border-2 border-rose-400 bg-rose-50 p-4 text-rose-950 shadow-sm">
                    <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wide text-rose-700">
                        Peringatan Alergi
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{patient.allergies}</p>
                    </div>
                  </div>
                )}

                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {patient.user.name}
                        </h3>
                        <p className="font-mono text-xs text-slate-500">
                          {patient.medicalRecordNo}
                        </p>
                      </div>
                      <GenderBadge gender={patient.gender} />
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <p className="text-slate-400">Usia</p>
                        <p className="font-bold text-slate-900">
                          {calculateAge(patient.dateOfBirth)} thn
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Gol. Darah</p>
                        <p className="font-bold text-slate-900">{patient.bloodType || '-'}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">BPJS</p>
                        <p className="font-bold text-slate-900 truncate">
                          {patient.bpjsStatus || (patient.bpjsNo ? 'Terdaftar' : '-')}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Riwayat Rekam Medis + Salin Resep Terakhir */}
                <Card>
                  <CardHeader className="pb-2.5 border-b border-slate-100 flex flex-row items-center justify-between">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Riwayat Medis ({records.length})
                    </CardTitle>
                    {records.some((r) => r.prescription?.items?.length) && !existingPrescription && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px] px-2"
                        onClick={copyLastPrescription}
                      >
                        <CopyCheck className="h-3 w-3" />
                        Salin Resep Terakhir
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="p-3.5 space-y-2.5">
                    {visibleRecords.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-2">
                        Pasien baru / belum ada riwayat kunjungan.
                      </p>
                    ) : (
                      <>
                        {visibleRecords.map((rec) => (
                          <div
                            key={rec.id}
                            className="rounded-xl border border-slate-200 p-2.5 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">{rec.diagnosis}</span>
                              {rec.icd10Code && (
                                <Badge variant="indigo" className="font-mono text-[10px]">
                                  {rec.icd10Code}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {formatDateTime(rec.appointment?.date || rec.createdAt)} • TD:{' '}
                              {rec.bloodPressure || '-'}
                            </p>
                            {rec.prescription?.items && rec.prescription.items.length > 0 && (
                              <p className="text-[11px] text-cyan-800 bg-cyan-50/70 rounded px-2 py-1">
                                Obat: {rec.prescription.items.map((i) => `${i.medicine.name} (${i.quantity})`).join(', ')}
                              </p>
                            )}
                          </div>
                        ))}
                        {records.length > 3 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="w-full h-7 text-xs"
                            onClick={() => setShowAllHistory((v) => !v)}
                          >
                            {showAllHistory ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" /> Sembunyikan
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" /> Lihat Semua ({records.length})
                              </>
                            )}
                          </Button>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        )}

        {/* RIGHT PANEL: Unified Clinical & Rx Workbench */}
        <div className={queueCollapsed ? 'lg:col-span-12 space-y-4' : 'lg:col-span-8 space-y-4'}>
          {!activeAppointmentId || appointmentQuery.isLoading ? (
            <Card>
              <CardContent className="py-16">
                {appointmentQuery.isLoading ? (
                  <Skeleton className="h-64 w-full" />
                ) : (
                  <EmptyState
                    icon={Stethoscope}
                    title="Belum ada pasien dipilih"
                    description="Pilih pasien dari antrean hari ini atau buka halaman Antrean & Janji Temu."
                    action={
                      <Button onClick={() => navigate('/appointments')}>
                        Buka Papan Antrean
                      </Button>
                    }
                  />
                )}
              </CardContent>
            </Card>
          ) : !appointment ? (
            <EmptyState
              icon={Stethoscope}
              title="Kunjungan tidak ditemukan"
              description="Data antrean tidak tersedia."
            />
          ) : (
            <>
              {/* Bar Template Kasus / Paket Terapi Cepat */}
              {!existingRecord && (
                <Card className="border-cyan-200/80 bg-gradient-to-r from-cyan-50/50 to-white">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-900 flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-cyan-600" />
                        Paket Terapi 1-Klik (Isi ICD-10 + SOAP + Resep Sekaligus)
                      </span>
                      <div className="flex items-center gap-1.5">
                        {records.some((r) => r.prescription?.items?.length) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs bg-white"
                            onClick={copyLastPrescription}
                          >
                            <CopyCheck className="h-3.5 w-3.5" />
                            Salin Resep Terakhir
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs bg-white"
                          disabled={diagnosis.trim().length < 3}
                          onClick={() => {
                            setTplName(diagnosis.trim());
                            setSaveTemplateOpen(true);
                          }}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Simpan Template Saya
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(templatesQuery.data ?? []).map((tpl) => (
                        <div
                          key={tpl.id}
                          className={`inline-flex items-center rounded-lg border text-xs transition-colors ${
                            tpl.doctorId
                              ? 'border-indigo-200 bg-indigo-50/70 text-indigo-900'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className="px-2.5 py-1.5 hover:bg-cyan-50 rounded-l-lg cursor-pointer flex items-center gap-1.5"
                          >
                            {tpl.icd10Code && (
                              <span className="font-mono font-bold text-[10px] text-cyan-700">
                                {tpl.icd10Code}
                              </span>
                            )}
                            <span className="font-medium">{tpl.name}</span>
                          </button>
                          {tpl.doctorId && (
                            <button
                              type="button"
                              title="Hapus template pribadi"
                              onClick={() => deleteTemplateMutation.mutate(tpl.id)}
                              className="px-1.5 py-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Card Rekam Medis & SOAP */}
              <Card>
                <CardHeader className="border-b border-slate-100 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        Pemeriksaan Klinis (TTV, SOAP &amp; Diagnosis)
                      </CardTitle>
                      {appointment.triage && !existingRecord && (
                        <p className="text-xs text-emerald-700 font-medium mt-1 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Tanda vital sudah terisi otomatis dari Triage Perawat ({appointment.triage.nurse?.name || 'Perawat'})
                        </p>
                      )}
                    </div>
                    {existingRecord && (
                      <div className="flex flex-wrap items-center gap-2">
                        {existingRecord.satusehatConditionId ? (
                          <Badge variant="default" className="text-[11px]">
                            SATUSEHAT OK
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={syncRecordSatusehatMutation.isPending}
                            onClick={() => syncRecordSatusehatMutation.mutate(existingRecord.id)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Sync SATUSEHAT
                          </Button>
                        )}
                        {appointment.isBpjs &&
                          (appointment.pcareVisitNo ? (
                            <Badge variant="success" className="text-[11px] font-mono">
                              PCare #{appointment.pcareVisitNo}
                            </Badge>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={syncKunjunganPcareMutation.isPending}
                              onClick={() => syncKunjunganPcareMutation.mutate(existingRecord.id)}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Kirim PCare
                            </Button>
                          ))}
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="p-5 space-y-5">
                  {existingRecord ? (
                    <div className="space-y-4">
                      <Alert variant="success">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <div className="text-xs sm:text-sm">
                          <strong>Rekam medis kunjungan ini sudah tersimpan:</strong>{' '}
                          {existingRecord.diagnosis}
                          {existingRecord.icd10Code && ` (${existingRecord.icd10Code})`}
                        </div>
                      </Alert>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-slate-400">Tekanan Darah</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {existingRecord.bloodPressure || '-'} mmHg
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-slate-400">Nadi / Napas</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {existingRecord.heartRate || '-'} / {existingRecord.respiratoryRate || '-'} x/mnt
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-slate-400">Suhu / SpO₂</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {existingRecord.temperature || '-'}°C / {existingRecord.spo2 || '-'}%
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-slate-400">BB / TB</p>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {existingRecord.weight || '-'} kg / {existingRecord.height || '-'} cm
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* TTV Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                        <div className="space-y-1">
                          <Label className="text-[11px] flex items-center gap-1">
                            <HeartPulse className="h-3 w-3 text-rose-500" /> TD (mmHg)
                          </Label>
                          <Input
                            placeholder="120/80"
                            value={bloodPressure}
                            onChange={(e) => setBloodPressure(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">Nadi (x/mnt)</Label>
                          <Input
                            type="number"
                            placeholder="80"
                            value={heartRate}
                            onChange={(e) => setHeartRate(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] flex items-center gap-1">
                            <Wind className="h-3 w-3 text-cyan-600" /> RR (x/mnt)
                          </Label>
                          <Input
                            type="number"
                            placeholder="20"
                            value={respiratoryRate}
                            onChange={(e) => setRespiratoryRate(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] flex items-center gap-1">
                            <Thermometer className="h-3 w-3 text-amber-500" /> Suhu (°C)
                          </Label>
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="36.8"
                            value={temperature}
                            onChange={(e) => setTemperature(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">SpO₂ (%)</Label>
                          <Input
                            type="number"
                            placeholder="98"
                            value={spo2}
                            onChange={(e) => setSpo2(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">BB (kg)</Label>
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="65"
                            value={weight}
                            onChange={(e) => setWeight(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">TB (cm)</Label>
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
                            Indeks Massa Tubuh (IMT): <strong>{bmi.bmi}</strong> —{' '}
                            <strong>{bmi.label}</strong>
                          </span>
                        </Alert>
                      )}

                      {/* SOAP: Subjective & Objective */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">S — Subjektif (Keluhan &amp; Anamnesis)</Label>
                          <Textarea
                            rows={3}
                            value={subjective}
                            onChange={(e) => setSubjective(e.target.value)}
                            placeholder="Keluhan pasien, onset, riwayat penyakit sekarang..."
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">O — Objektif (Pemeriksaan Fisik)</Label>
                          <Textarea
                            rows={2}
                            value={objective}
                            onChange={(e) => setObjective(e.target.value)}
                            placeholder="Keadaan umum, status lokalis / fisik..."
                          />
                          <div className="flex flex-wrap gap-1">
                            {OBJECTIVE_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() =>
                                  setObjective((prev) => (prev ? `${prev}; ${chip}` : chip))
                                }
                                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600 hover:bg-cyan-50 cursor-pointer"
                              >
                                + {chip}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* A — Assessment: ICD-10 + Diagnosis */}
                      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                        <div className="space-y-1.5 relative">
                          <Label className="text-xs font-bold">
                            A — Cari Kode ICD-10 (SATUSEHAT &amp; PCare)
                          </Label>
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              className="pl-9 bg-white"
                              placeholder="Ketik kode atau nama penyakit (misal: J06, ISPA, Hipertensi, K30)..."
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
                            <div className="flex items-center justify-between gap-2 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs">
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
                            <div className="absolute z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg p-1">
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
                          <Label className="text-xs font-bold">Diagnosis Utama *</Label>
                          <Input
                            className="bg-white"
                            placeholder="Contoh: Infeksi Saluran Pernapasan Atas (ISPA)"
                            value={diagnosis}
                            onChange={(e) => setDiagnosis(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      {/* P — Plan + Status Pulang PCare */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">P — Rencana Terapi &amp; Edukasi</Label>
                          <Textarea
                            rows={2}
                            value={plan}
                            onChange={(e) => setPlan(e.target.value)}
                            placeholder="Edukasi gaya hidup, diet, dan anjuran kontrol..."
                          />
                          <div className="flex flex-wrap gap-1">
                            {PLAN_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() =>
                                  setPlan((prev) => (prev ? `${prev}; ${chip}` : chip))
                                }
                                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600 hover:bg-cyan-50 cursor-pointer"
                              >
                                + {chip}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold">Status Pulang (PCare FKTP)</Label>
                            <Select value={dischargeStatus} onValueChange={setDischargeStatus}>
                              <SelectTrigger>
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

                          <div className="space-y-1.5">
                            <Label className="text-xs">Catatan Tambahan Klinis</Label>
                            <Input
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Catatan khusus pemeriksaan..."
                            />
                          </div>
                        </div>
                      </div>

                      {(dischargeStatus === '4' || dischargeStatus === '6') && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                          <div className="space-y-1">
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
                          <div className="space-y-1">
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
                          <div className="space-y-1 sm:col-span-2">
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
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Card Resep Elektronik Terpadu di Layar yang Sama */}
              <Card>
                <CardHeader className="border-b border-slate-100 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Pill className="h-5 w-5 text-cyan-600" />
                      <CardTitle className="text-base">Resep Obat Elektronik</CardTitle>
                    </div>

                    {existingPrescription ? (
                      <PrescriptionStatusBadge status={existingPrescription.status} />
                    ) : (
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <Switch
                          checked={includePrescription}
                          onCheckedChange={setIncludePrescription}
                        />
                        Sertakan Resep Obat ke Farmasi
                      </label>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="p-5">
                  {existingPrescription ? (
                    <div className="space-y-3">
                      <Alert variant="success">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span className="text-xs sm:text-sm">
                          Resep untuk kunjungan ini sudah dikirim ke bagian farmasi ({existingPrescription.status}).
                        </span>
                      </Alert>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => navigate('/prescriptions')}>
                          Pantau Antrean Resep
                        </Button>
                        {nextWaitingInQueue && (
                          <Button
                            size="sm"
                            onClick={() => callMutation.mutate(nextWaitingInQueue.id)}
                          >
                            Buka Pasien Berikutnya <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : !includePrescription ? (
                    <p className="text-xs text-slate-500 text-center py-3">
                      Kunjungan akan disimpan tanpa meresepkan obat. Aktifkan switch di kanan atas bila perlu memberi resep.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {rxItems.map((item, idx) => {
                        const med = medicineMap.get(item.medicineId);
                        const overStock = med && item.quantity > med.stock;

                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Obat #{idx + 1}
                              </span>
                              {rxItems.length > 1 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-2 text-xs text-rose-600 hover:bg-rose-50"
                                  onClick={() => removeRxItem(idx)}
                                >
                                  <Trash2 className="h-3 w-3" /> Hapus
                                </Button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                              <div className="sm:col-span-8 space-y-1">
                                <Label className="text-xs">Cari &amp; Pilih Obat *</Label>
                                <MedicineCombobox
                                  medicines={medicines}
                                  selectedId={item.medicineId}
                                  onSelect={(id) => updateRxItem(idx, 'medicineId', id)}
                                />
                              </div>

                              <div className="sm:col-span-4 space-y-1">
                                <Label className="text-xs">
                                  Jumlah {med ? `(${med.unit})` : ''} *
                                </Label>
                                <Input
                                  type="number"
                                  min={1}
                                  className="bg-white"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateRxItem(idx, 'quantity', Math.max(1, Number(e.target.value)))
                                  }
                                />
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {QTY_CHIPS.map((q) => (
                                    <button
                                      key={q}
                                      type="button"
                                      onClick={() => updateRxItem(idx, 'quantity', q)}
                                      className={`rounded px-1.5 py-0.5 text-[10px] border cursor-pointer ${
                                        item.quantity === q
                                          ? 'border-cyan-500 bg-cyan-50 text-cyan-800 font-bold'
                                          : 'border-slate-200 bg-white text-slate-600'
                                      }`}
                                    >
                                      {q}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {overStock && (
                              <p className="text-xs font-semibold text-amber-700">
                                Perhatian: Jumlah ({item.quantity}) melebihi stok ({med.stock} {med.unit}).
                              </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <Label className="text-xs">Aturan Pakai *</Label>
                                <Input
                                  className="bg-white"
                                  value={item.dosage}
                                  onChange={(e) => updateRxItem(idx, 'dosage', e.target.value)}
                                />
                                <div className="flex flex-wrap gap-1">
                                  {DOSAGE_PRESETS.map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => updateRxItem(idx, 'dosage', preset)}
                                      className={`rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                                        item.dosage === preset
                                          ? 'border-cyan-500 bg-cyan-50 text-cyan-800 font-semibold'
                                          : 'border-slate-200 bg-white text-slate-600'
                                      }`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Catatan Item</Label>
                                <Input
                                  className="bg-white"
                                  value={item.notes}
                                  onChange={(e) => updateRxItem(idx, 'notes', e.target.value)}
                                  placeholder="Misal: habiskan, bila demam saja"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={addRxItem}
                        className="w-full border-dashed"
                      >
                        <Plus className="h-4 w-4" />
                        Tambah Baris Obat
                      </Button>

                      <div className="space-y-1">
                        <Label className="text-xs">Catatan Umum Resep untuk Apoteker</Label>
                        <Input
                          value={rxNotes}
                          onChange={(e) => setRxNotes(e.target.value)}
                          placeholder="Catatan peracikan atau edukasi penyerahan obat..."
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Sticky Submit Footer */}
              {!existingPrescription && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 px-5 py-4 text-white shadow-lg">
                  <div>
                    <p className="text-xs text-slate-300">
                      {includePrescription ? 'Estimasi Total Biaya Obat' : 'Mode Pemeriksaan Tanpa Resep'}
                    </p>
                    <p className="text-xl font-bold tabular-nums">
                      {includePrescription ? formatRupiah(estimatedRxTotal) : 'Konsultasi Saja'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Shortcut: Ctrl+Enter untuk Simpan &amp; Buka Pasien Berikutnya
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={saveAllMutation.isPending}
                      onClick={() => validateAndSubmit(false)}
                    >
                      <Send className="h-4 w-4" />
                      {existingRecord ? 'Kirim Resep Saja' : 'Simpan Pemeriksaan'}
                    </Button>
                    <Button
                      type="button"
                      disabled={saveAllMutation.isPending}
                      onClick={() => validateAndSubmit(true)}
                      className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
                    >
                      {saveAllMutation.isPending
                        ? 'Menyimpan...'
                        : 'Simpan & Buka Pasien Berikutnya'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal Simpan Template Pribadi Dokter */}
      <Dialog open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Simpan sebagai Template Kasus Saya</DialogTitle>
            <DialogDescription>
              ICD-10, Diagnosis, SOAP, dan susunan resep obat saat ini akan tersimpan ke akun Anda untuk dipakai ulang 1-klik.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tplName.trim().length < 2) {
                toast.error('Nama template minimal 2 karakter.');
                return;
              }
              saveTemplateMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Nama Template *</Label>
              <Input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Misal: ISPA Dewasa Paket A"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori Poli / Kasus</Label>
              <Input
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                placeholder="Misal: Respirasi, Anak, Kulit"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSaveTemplateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveTemplateMutation.isPending}>
                {saveTemplateMutation.isPending ? 'Menyimpan...' : 'Simpan Template'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
