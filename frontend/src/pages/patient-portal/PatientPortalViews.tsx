import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  HeartPulse,
  Phone,
  Pill,
  Plus,
  ShieldCheck,
  Thermometer,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { billingsApi } from '@/api/billings.api';
import { doctorsApi } from '@/api/doctors.api';
import { patientsApi } from '@/api/patients.api';
import { prescriptionsApi } from '@/api/prescriptions.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  calculateAge,
  calculateBmi,
  DAY_LABELS_ID,
  DAYS_ORDER,
  formatDate,
  formatDateTime,
  formatRupiah,
  getDayKeyFromDate,
  getLocalDateKey,
} from '@/lib/format';
import type { Appointment, Billing, BloodType, Gender, Patient } from '@/types/api';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  AppointmentStatusBadge,
  GenderBadge,
  PaymentStatusBadge,
  PrescriptionStatusBadge,
} from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function useMyPatientProfile() {
  const query = useQuery({
    queryKey: ['my-patient-profile'],
    queryFn: patientsApi.getMe,
    retry: (failureCount, err) => {
      if (axios.isAxiosError(err) && err.response?.status === 404) return false;
      return failureCount < 2;
    },
  });

  const isMissingProfile =
    query.isError &&
    axios.isAxiosError(query.error) &&
    query.error.response?.status === 404;

  return { ...query, isMissingProfile };
}

export function PatientOnboardingCard({
  onCompleted,
}: {
  onCompleted?: (patient: Patient) => void;
}) {
  const queryClient = useQueryClient();
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender>('LAKI_LAKI');
  const [bloodType, setBloodType] = useState('NONE');
  const [allergies, setAllergies] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');

  const createProfileMutation = useMutation({
    mutationFn: patientsApi.createMe,
    onSuccess: (patient) => {
      toast.success(
        `Profil pasien berhasil dibuat! No. RM Anda: ${patient.medicalRecordNo}`
      );
      queryClient.invalidateQueries({ queryKey: ['my-patient-profile'] });
      onCompleted?.(patient);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateOfBirth) {
      toast.error('Tanggal lahir wajib diisi.');
      return;
    }
    createProfileMutation.mutate({
      dateOfBirth,
      gender,
      bloodType:
        bloodType !== 'NONE' ? (bloodType as BloodType) : undefined,
      allergies: allergies.trim() || undefined,
      emergencyContact: emergencyContact.trim() || undefined,
      address: address.trim() || undefined,
    });
  };

  return (
    <Card className="max-w-2xl mx-auto border-cyan-200 shadow-sm">
      <CardHeader className="border-b border-slate-100 bg-cyan-50/50 rounded-t-xl">
        <CardTitle className="flex items-center gap-2 text-cyan-950">
          <ShieldCheck className="h-5 w-5 text-cyan-600" />
          Lengkapi Profil Pasien Anda
        </CardTitle>
        <p className="text-sm text-slate-600">
          Akun Anda belum terhubung dengan Kartu Rekam Medis klinik. Isi data
          singkat berikut satu kali untuk mulai memesan antrean dan mengakses
          rekam medis.
        </p>
      </CardHeader>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="onb-dob">Tanggal Lahir *</Label>
              <Input
                id="onb-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Jenis Kelamin *</Label>
              <Select
                value={gender}
                onValueChange={(v) => setGender(v as Gender)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                  <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Golongan Darah</Label>
              <Select value={bloodType} onValueChange={setBloodType}>
                <SelectTrigger>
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
              <Label htmlFor="onb-allergy">Riwayat Alergi (Opsional)</Label>
              <Input
                id="onb-allergy"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="Contoh: Penisilin / Kacang"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="onb-emergency">Kontak Darurat (Opsional)</Label>
              <Input
                id="onb-emergency"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="No. HP keluarga terdekat"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-address">Alamat Lengkap (Opsional)</Label>
            <Textarea
              id="onb-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat tempat tinggal saat ini..."
            />
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={createProfileMutation.isPending}
          >
            {createProfileMutation.isPending
              ? 'Menyimpan Profil...'
              : 'Aktifkan Kartu Pasien Saya'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function PatientAppointmentsView() {
  const queryClient = useQueryClient();
  const profileQuery = useMyPatientProfile();
  const [bookOpen, setBookOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [doctorId, setDoctorId] = useState('');
  const [dateTime, setDateTime] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return `${getLocalDateKey(tomorrow)}T09:00`;
  });
  const [complaint, setComplaint] = useState('');

  const appointmentsQuery = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () => appointmentsApi.getMy({ limit: 50 }),
    enabled: Boolean(profileQuery.data),
  });

  const doctorsQuery = useQuery({
    queryKey: ['portal-doctors'],
    queryFn: () => doctorsApi.getAll({ limit: 50 }),
    enabled: bookOpen,
  });

  const selectedDoctor = useMemo(
    () => doctorsQuery.data?.data.find((d) => d.id === doctorId),
    [doctorsQuery.data, doctorId]
  );

  const scheduleCheck = useMemo(() => {
    if (!selectedDoctor || !dateTime) return null;
    const d = new Date(dateTime);
    if (Number.isNaN(d.getTime()) || d <= new Date()) {
      return {
        ok: false,
        message: 'Pilih tanggal dan jam di masa mendatang.',
      };
    }
    const dayKey = getDayKeyFromDate(d);
    const slot = selectedDoctor.schedule?.[dayKey];
    if (!slot) {
      return {
        ok: false,
        message: `Dokter tidak praktek pada hari ${DAY_LABELS_ID[dayKey]}.`,
      };
    }
    return {
      ok: true,
      message: `Tersedia pada hari ${DAY_LABELS_ID[dayKey]} (${slot[0]}–${slot[1]} WIB).`,
    };
  }, [selectedDoctor, dateTime]);

  const bookMutation = useMutation({
    mutationFn: appointmentsApi.createMy,
    onSuccess: (apt) => {
      toast.success(
        `Janji temu dibuat! Nomor antrean Anda: #${String(apt.queueNumber).padStart(2, '0')}`
      );
      queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
      setBookOpen(false);
      setDoctorId('');
      setComplaint('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: appointmentsApi.cancel,
    onSuccess: () => {
      toast.success('Janji temu berhasil dibatalkan.');
      queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
      setCancelTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (profileQuery.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (profileQuery.isMissingProfile) {
    return <PatientOnboardingCard />;
  }

  const appointments = appointmentsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Janji Temu &amp; Antrean Saya"
        description="Pantau nomor antrean aktif Anda atau pesan jadwal konsultasi dokter baru."
        actions={
          <Button onClick={() => setBookOpen(true)}>
            <Plus className="h-4 w-4" />
            Buat Janji Temu
          </Button>
        }
      />

      {appointmentsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : appointmentsQuery.isError ? (
        <ErrorState
          compact={false}
          title="Gagal memuat janji temu"
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => appointmentsQuery.refetch()}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Belum ada janji temu"
          description="Pesan janji temu dengan dokter klinik kami secara langsung."
          action={
            <Button onClick={() => setBookOpen(true)}>
              <Plus className="h-4 w-4" />
              Buat Janji Temu
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {appointments.map((apt) => (
            <Card key={apt.id}>
              <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-2xl bg-cyan-50 border border-cyan-200 text-cyan-800 font-bold tabular-nums">
                    <span className="text-[10px] uppercase">No</span>
                    <span className="text-lg leading-none">
                      {String(apt.queueNumber).padStart(2, '0')}
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">
                        {apt.doctor.user.name}
                      </h3>
                      <AppointmentStatusBadge status={apt.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {apt.doctor.specialization} • {formatDateTime(apt.date)}
                    </p>
                    {apt.complaint && (
                      <p className="text-sm text-slate-700 mt-1">
                        Keluhan: {apt.complaint}
                      </p>
                    )}
                  </div>
                </div>

                {apt.status === 'MENUNGGU' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                    onClick={() => setCancelTarget(apt)}
                  >
                    <XCircle className="h-4 w-4" />
                    Batalkan
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Booking Mandiri Pasien */}
      <Dialog open={bookOpen} onOpenChange={setBookOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat Janji Temu Dokter</DialogTitle>
            <DialogDescription>
              Pilih dokter dan waktu kunjungan sesuai jadwal praktek yang
              tersedia.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!doctorId) {
                toast.error('Pilih dokter terlebih dahulu.');
                return;
              }
              if (scheduleCheck && !scheduleCheck.ok) {
                toast.error(scheduleCheck.message);
                return;
              }
              if (complaint.trim().length < 3) {
                toast.error('Keluhan minimal 3 karakter.');
                return;
              }
              bookMutation.mutate({
                doctorId,
                date: new Date(dateTime).toISOString(),
                complaint: complaint.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Pilih Dokter *</Label>
              <Select value={doctorId} onValueChange={setDoctorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih dokter tujuan..." />
                </SelectTrigger>
                <SelectContent>
                  {(doctorsQuery.data?.data ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.user.name} — {d.specialization} (
                      {formatRupiah(d.consultFee)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedDoctor && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {DAYS_ORDER.filter((d) =>
                    Boolean(selectedDoctor.schedule?.[d])
                  ).map((d) => (
                    <Badge key={d} variant="outline" className="text-[11px]">
                      {DAY_LABELS_ID[d]} ({selectedDoctor.schedule[d]?.[0]}–
                      {selectedDoctor.schedule[d]?.[1]})
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Tanggal &amp; Jam Kunjungan *</Label>
              <Input
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                required
              />
              {scheduleCheck && (
                <Alert
                  variant={scheduleCheck.ok ? 'success' : 'destructive'}
                  className="py-2 px-3 text-xs"
                >
                  {scheduleCheck.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{scheduleCheck.message}</span>
                </Alert>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Keluhan Anda *</Label>
              <Textarea
                rows={3}
                value={complaint}
                onChange={(e) => setComplaint(e.target.value)}
                placeholder="Ceritakan keluhan yang sedang dirasakan..."
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBookOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={
                  bookMutation.isPending ||
                  Boolean(scheduleCheck && !scheduleCheck.ok)
                }
              >
                {bookMutation.isPending ? 'Memesan...' : 'Konfirmasi Janji Temu'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Batalkan Janji Temu?"
        description={`Antrean #${String(cancelTarget?.queueNumber ?? 0).padStart(2, '0')} bersama ${cancelTarget?.doctor.user.name} akan dibatalkan.`}
        confirmLabel="Ya, Batalkan"
        loading={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
      />
    </div>
  );
}

export function PatientMedicalRecordsView() {
  const profileQuery = useMyPatientProfile();
  const patientId = profileQuery.data?.id;

  const recordsQuery = useQuery({
    queryKey: ['my-medical-records', patientId],
    queryFn: () => patientsApi.getMedicalRecords(patientId!),
    enabled: Boolean(patientId),
  });

  if (profileQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (profileQuery.isMissingProfile) return <PatientOnboardingCard />;

  const records = recordsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat Rekam Medis Saya"
        description="Catatan hasil pemeriksaan dokter, tanda vital, diagnosis, dan resep terkait."
      />

      {recordsQuery.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : records.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Belum ada riwayat rekam medis"
          description="Hasil konsultasi Anda dengan dokter klinik akan muncul di sini."
        />
      ) : (
        <div className="space-y-4">
          {records.map((rec) => {
            const bmi = calculateBmi(rec.weight, rec.height);
            return (
              <Card key={rec.id}>
                <CardHeader className="pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle>{rec.diagnosis}</CardTitle>
                      <p className="text-xs text-slate-500 mt-1">
                        {formatDateTime(rec.appointment?.date || rec.createdAt)}
                        {rec.appointment?.doctor &&
                          ` • ${rec.appointment.doctor.user.name} (${rec.appointment.doctor.specialization})`}
                      </p>
                    </div>
                    {rec.prescription && (
                      <PrescriptionStatusBadge status={rec.prescription.status} />
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
                        Tekanan Darah
                      </p>
                      <p className="mt-1 text-sm font-bold tabular-nums">
                        {rec.bloodPressure ? `${rec.bloodPressure} mmHg` : '-'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                        Suhu
                      </p>
                      <p className="mt-1 text-sm font-bold tabular-nums">
                        {rec.temperature ? `${rec.temperature} °C` : '-'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400">Berat</p>
                      <p className="mt-1 text-sm font-bold tabular-nums">
                        {rec.weight ? `${rec.weight} kg` : '-'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400">Tinggi</p>
                      <p className="mt-1 text-sm font-bold tabular-nums">
                        {rec.height ? `${rec.height} cm` : '-'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-400">IMT</p>
                      <p className="mt-1 text-sm font-bold tabular-nums">
                        {bmi ? `${bmi.bmi} (${bmi.label})` : '-'}
                      </p>
                    </div>
                  </div>
                  {rec.notes && (
                    <p className="text-sm text-slate-700 bg-cyan-50/50 rounded-xl p-3">
                      <strong>Catatan Dokter:</strong> {rec.notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PatientPrescriptionsView() {
  const profileQuery = useMyPatientProfile();
  const rxQuery = useQuery({
    queryKey: ['my-prescriptions'],
    queryFn: () => prescriptionsApi.getMy({ limit: 50 }),
    enabled: Boolean(profileQuery.data),
  });

  if (profileQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (profileQuery.isMissingProfile) return <PatientOnboardingCard />;

  const prescriptions = rxQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resep Obat Saya"
        description="Daftar obat yang diresepkan dokter beserta panduan dosis pemakaian."
      />

      {rxQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : prescriptions.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="Belum ada resep obat"
          description="Resep obat dari hasil konsultasi akan tampil di sini."
        />
      ) : (
        <div className="space-y-4">
          {prescriptions.map((rx) => (
            <Card key={rx.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {rx.medicalRecord.diagnosis}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {rx.medicalRecord.appointment.doctor.user.name} •{' '}
                      {formatDateTime(rx.createdAt)}
                    </p>
                  </div>
                  <PrescriptionStatusBadge status={rx.status} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {rx.items.map((it) => (
                    <div
                      key={it.id}
                      className="rounded-xl border border-slate-200 p-3.5 flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {it.medicine.name}
                        </p>
                        <p className="text-xs font-medium text-cyan-700 mt-0.5">
                          Aturan pakai: {it.dosage}
                        </p>
                        {it.notes && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {it.notes}
                          </p>
                        )}
                      </div>
                      <Badge variant="outline">
                        {it.quantity} {it.medicine.unit}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientBillingsView() {
  const profileQuery = useMyPatientProfile();
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  const billingsQuery = useQuery({
    queryKey: ['my-billings'],
    queryFn: () => billingsApi.getMy({ limit: 50 }),
    enabled: Boolean(profileQuery.data),
  });

  const handlePdf = async (billing: Billing, mode: 'preview' | 'download') => {
    try {
      setPdfBusyId(billing.id);
      const blob = await billingsApi.fetchPdfBlob(billing.id);
      const url = URL.createObjectURL(blob);
      if (mode === 'preview') {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice-${billing.invoiceNumber}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setPdfBusyId(null);
    }
  };

  if (profileQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (profileQuery.isMissingProfile) return <PatientOnboardingCard />;

  const billings = billingsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tagihan &amp; Bukti Pembayaran Saya"
        description="Lihat rincian biaya konsultasi dan obat serta unduh invoice PDF resmi."
      />

      {billingsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : billings.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Belum ada tagihan"
          description="Riwayat invoice kunjungan Anda akan muncul di sini."
        />
      ) : (
        <div className="space-y-4">
          {billings.map((b) => {
            const sisa = Math.max(
              0,
              Number(b.totalAmount) - Number(b.paidAmount)
            );
            return (
              <Card key={b.id}>
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {b.invoiceNumber}
                      </span>
                      <PaymentStatusBadge status={b.paymentStatus} />
                      {b.isBpjs && <Badge variant="default">BPJS</Badge>}
                    </div>
                    <p className="text-xs text-slate-500">
                      {b.appointment.doctor.user.name} •{' '}
                      {formatDateTime(b.createdAt)}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-1 text-sm tabular-nums">
                      <span>
                        Total: <strong>{formatRupiah(b.totalAmount)}</strong>
                      </span>
                      <span className="text-emerald-700">
                        Dibayar: <strong>{formatRupiah(b.paidAmount)}</strong>
                      </span>
                      {sisa > 0 && (
                        <span className="text-rose-600">
                          Sisa: <strong>{formatRupiah(sisa)}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pdfBusyId === b.id}
                      onClick={() => handlePdf(b, 'preview')}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Lihat PDF
                    </Button>
                    <Button
                      size="sm"
                      disabled={pdfBusyId === b.id}
                      onClick={() => handlePdf(b, 'download')}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PatientProfileView() {
  const queryClient = useQueryClient();
  const profileQuery = useMyPatientProfile();
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodType, setBloodType] = useState('NONE');
  const [allergies, setAllergies] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof patientsApi.update>[1]) =>
      patientsApi.update(profileQuery.data!.id, payload),
    onSuccess: () => {
      toast.success('Profil pasien berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['my-patient-profile'] });
      setEditing(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (profileQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (profileQuery.isMissingProfile) return <PatientOnboardingCard />;

  const patient = profileQuery.data;
  if (!patient) return null;

  const openEdit = () => {
    setName(patient.user.name);
    setPhone(patient.user.phone ?? '');
    setBloodType(patient.bloodType ?? 'NONE');
    setAllergies(patient.allergies ?? '');
    setEmergencyContact(patient.emergencyContact ?? '');
    setAddress(patient.address ?? '');
    setEditing(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kartu &amp; Profil Pasien"
        description="Tunjukkan Kartu Pasien Digital Anda saat registrasi di meja resepsionis klinik."
        actions={
          <Button variant="outline" onClick={openEdit}>
            Perbarui Profil
          </Button>
        }
      />

      {/* Digital Member Card */}
      <div className="max-w-xl rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-900 p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-cyan-500/15 blur-2xl" />
        <div className="relative z-10 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                Kartu Pasien Digital
              </p>
              <h2 className="mt-1 text-2xl font-extrabold">
                {patient.user.name}
              </h2>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-1.5 backdrop-blur-xs text-right">
              <p className="text-[10px] text-cyan-200 uppercase">Gol. Darah</p>
              <p className="text-lg font-extrabold">
                {patient.bloodType || '-'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 border-t border-white/15 text-sm">
            <div>
              <p className="text-[11px] text-slate-300">No. Rekam Medis</p>
              <p className="font-mono font-bold text-cyan-200 mt-0.5">
                {patient.medicalRecordNo}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Usia</p>
              <p className="font-semibold mt-0.5">
                {calculateAge(patient.dateOfBirth)} tahun
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Telepon</p>
              <p className="font-semibold mt-0.5">
                {patient.user.phone || '-'}
              </p>
            </div>
          </div>

          {patient.allergies && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2.5 text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0" />
              <span>
                Alergi Tercatat: <strong>{patient.allergies}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      <Card className="max-w-xl">
        <CardContent className="p-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Tanggal Lahir</span>
            <span className="font-semibold">
              {formatDate(patient.dateOfBirth)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Jenis Kelamin</span>
            <GenderBadge gender={patient.gender} />
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Kontak Darurat</span>
            <span className="font-semibold flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 text-cyan-600" />
              {patient.emergencyContact || '-'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100">
            <p className="text-slate-500 text-xs mb-1">Alamat</p>
            <p className="font-medium text-slate-800">
              {patient.address || '-'}
            </p>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Perbarui Profil Pasien</DialogTitle>
            <DialogDescription>
              Pastikan nomor telepon, alergi, dan kontak darurat Anda selalu
              mutakhir.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate({
                name,
                phone: phone || undefined,
                bloodType:
                  bloodType !== 'NONE' ? (bloodType as BloodType) : undefined,
                allergies: allergies || undefined,
                emergencyContact: emergencyContact || undefined,
                address: address || undefined,
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nama Lengkap</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>No. Telepon</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Golongan Darah</Label>
                <Select value={bloodType} onValueChange={setBloodType}>
                  <SelectTrigger>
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
              <div className="space-y-1.5">
                <Label>Kontak Darurat</Label>
                <Input
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Riwayat Alergi</Label>
              <Input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Alamat</Label>
              <Textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
