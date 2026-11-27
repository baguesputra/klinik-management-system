import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Calendar,
  Edit,
  FileText,
  HeartPulse,
  Phone,
  Pill,
  Thermometer,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { patientsApi } from '@/api/patients.api';
import { integrationsApi } from '@/api/integrations.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  calculateAge,
  calculateBmi,
  formatDate,
  formatDateTime,
} from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import type { BloodType } from '@/types/api';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(user?.role ?? '');

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodType, setBloodType] = useState('NONE');
  const [allergies, setAllergies] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');
  const [nik, setNik] = useState('');
  const [bpjsNo, setBpjsNo] = useState('');

  const patientQuery = useQuery({
    queryKey: ['patient-detail', id],
    queryFn: () => patientsApi.getById(id!),
    enabled: Boolean(id),
  });

  const recordsQuery = useQuery({
    queryKey: ['patient-records', id],
    queryFn: () => patientsApi.getMedicalRecords(id!),
    enabled: Boolean(id),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof patientsApi.update>[1]) =>
      patientsApi.update(id!, payload),
    onSuccess: () => {
      toast.success('Profil pasien berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['patient-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setEditOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const bpjsCheckMutation = useMutation({
    mutationFn: (p: { nik?: string | null; bpjsNo?: string | null }) =>
      integrationsApi.checkPeserta({
        nik: p.nik || undefined,
        bpjsNo: p.bpjsNo || undefined,
        patientId: id!,
      }),
    onSuccess: (res) => {
      toast.success(`Kepesertaan BPJS: ${res.ketAktif} (${res.jnsKelas?.nama || '-'})`);
      queryClient.invalidateQueries({ queryKey: ['patient-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const lookupIhsMutation = useMutation({
    mutationFn: (patientNik: string) =>
      integrationsApi.lookupPatient({ nik: patientNik, patientId: id! }),
    onSuccess: (res) => {
      toast.success(`IHS Patient SATUSEHAT: ${res.satusehatPatientId}`);
      queryClient.invalidateQueries({ queryKey: ['patient-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openEditModal = () => {
    const p = patientQuery.data;
    if (!p) return;
    setName(p.user.name);
    setPhone(p.user.phone ?? '');
    setBloodType(p.bloodType ?? 'NONE');
    setAllergies(p.allergies ?? '');
    setEmergencyContact(p.emergencyContact ?? '');
    setAddress(p.address ?? '');
    setNik(p.nik ?? '');
    setBpjsNo(p.bpjsNo ?? '');
    setEditOpen(true);
  };

  if (patientQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const patient = patientQuery.data;
  if (!patient) {
    return (
      <EmptyState
        icon={User}
        title="Pasien tidak ditemukan"
        description="Data pasien tidak tersedia atau Anda tidak memiliki akses."
      />
    );
  }

  const records = recordsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={patient.user.name}
        description={`No. Rekam Medis: ${patient.medicalRecordNo}`}
        backTo="/patients"
        actions={
          canEdit && (
            <Button variant="outline" onClick={openEditModal}>
              <Edit className="h-4 w-4" />
              Edit Data Pasien
            </Button>
          )
        }
      />

      {patient.allergies && (
        <div className="flex items-start gap-3 rounded-2xl border-2 border-rose-300 bg-rose-50 px-5 py-4 text-rose-900 shadow-xs">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">Peringatan Alergi Pasien</p>
            <p className="text-sm mt-0.5">
              Pasien memiliki alergi tercatat: <strong>{patient.allergies}</strong>.
              Harap perhatikan sebelum meresepkan obat.
            </p>
          </div>
        </div>
      )}

      {/* Identitas Pasien */}
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
            <div>
              <p className="text-xs font-medium text-slate-400">No. RM</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                {patient.medicalRecordNo}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Usia &amp; Tgl Lahir</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {calculateAge(patient.dateOfBirth)} tahun
              </p>
              <p className="text-xs text-slate-500">
                {formatDate(patient.dateOfBirth)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Jenis Kelamin</p>
              <div className="mt-1">
                <GenderBadge gender={patient.gender} />
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Gol. Darah</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {patient.bloodType ? `Golongan ${patient.bloodType}` : '-'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Telepon</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-cyan-600" />
                {patient.user.phone || '-'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Kontak Darurat</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {patient.emergencyContact || '-'}
              </p>
            </div>
          </div>
          {patient.address && (
            <div className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-600">
              <span className="font-semibold text-slate-700">Alamat:</span>{' '}
              {patient.address}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Status Integrasi Nasional (SATUSEHAT IHS & BPJS Kesehatan) */}
      <Card className="border-cyan-200/80 bg-gradient-to-br from-white to-cyan-50/30">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-bold text-slate-900">
              Identitas Nasional: SATUSEHAT &amp; BPJS Kesehatan
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!patient.nik || lookupIhsMutation.isPending}
                onClick={() => patient.nik && lookupIhsMutation.mutate(patient.nik)}
              >
                {lookupIhsMutation.isPending ? 'Mencari IHS...' : 'Lookup IHS SATUSEHAT'}
              </Button>
              <Button
                size="sm"
                disabled={(!patient.nik && !patient.bpjsNo) || bpjsCheckMutation.isPending}
                onClick={() => bpjsCheckMutation.mutate({ nik: patient.nik, bpjsNo: patient.bpjsNo })}
              >
                {bpjsCheckMutation.isPending ? 'Memeriksa...' : 'Cek Kepesertaan BPJS'}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-400">NIK (16 Digit)</p>
            <p className="mt-1 font-mono font-semibold text-slate-900">
              {patient.nik || 'Belum diisi'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">IHS Patient ID (SATUSEHAT)</p>
            <p className="mt-1 font-mono font-semibold text-cyan-800">
              {patient.satusehatPatientId || 'Belum lookup'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">No. Kartu BPJS</p>
            <p className="mt-1 font-mono font-semibold text-slate-900">
              {patient.bpjsNo || 'Belum diisi'}
            </p>
            {patient.bpjsProviderName && (
              <p className="text-xs text-slate-500 mt-0.5">{patient.bpjsProviderName}</p>
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Status &amp; Kelas BPJS</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {patient.bpjsStatus ? (
                <Badge variant={patient.bpjsStatus === 'AKTIF' ? 'success' : 'destructive'}>
                  {patient.bpjsStatus}
                </Badge>
              ) : (
                <Badge variant="secondary">Belum dicek</Badge>
              )}
              {patient.bpjsClass && <Badge variant="outline">{patient.bpjsClass}</Badge>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs Rekam Medis & Kunjungan */}
      <Tabs defaultValue="records">
        <TabsList>
          <TabsTrigger value="records">
            <Activity className="h-4 w-4" />
            Riwayat Rekam Medis ({records.length})
          </TabsTrigger>
          <TabsTrigger value="appointments">
            <Calendar className="h-4 w-4" />
            Riwayat Kunjungan ({patient.appointments?.length ?? 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="records" className="space-y-4">
          {recordsQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : records.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada rekam medis"
              description="Pasien ini belum memiliki catatan pemeriksaan medis."
            />
          ) : (
            records.map((rec) => {
              const bmi = calculateBmi(rec.weight, rec.height);
              return (
                <Card key={rec.id}>
                  <CardHeader className="pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base text-slate-900">
                            {rec.diagnosis}
                          </CardTitle>
                          {rec.icd10Code && (
                            <Badge variant="indigo" className="font-mono">
                              ICD-10: {rec.icd10Code}
                            </Badge>
                          )}
                          {rec.satusehatConditionId && (
                            <Badge variant="default" className="text-[11px]">
                              SATUSEHAT Tersinkron
                            </Badge>
                          )}
                          {rec.appointment?.pcareVisitNo && (
                            <Badge variant="success" className="text-[11px]">
                              PCare: {rec.appointment.pcareVisitNo}
                            </Badge>
                          )}
                        </div>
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
                    {rec.appointment?.complaint && (
                      <p className="text-sm text-slate-700">
                        <span className="font-semibold">Keluhan:</span>{' '}
                        {rec.appointment.complaint}
                      </p>
                    )}

                    {/* Tanda Vital */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                          <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
                          Tekanan Darah
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                          {rec.bloodPressure ? `${rec.bloodPressure} mmHg` : '-'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                          <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                          Suhu Tubuh
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                          {rec.temperature ? `${rec.temperature} °C` : '-'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-400">
                          Berat Badan
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                          {rec.weight ? `${rec.weight} kg` : '-'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-400">
                          Tinggi Badan
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                          {rec.height ? `${rec.height} cm` : '-'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-400">
                          Indeks Massa Tubuh
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                          {bmi ? `${bmi.bmi} (${bmi.label})` : '-'}
                        </p>
                      </div>
                    </div>

                    {rec.notes && (
                      <div className="rounded-xl bg-cyan-50/50 border border-cyan-100 p-3.5 text-sm text-slate-700">
                        <span className="font-semibold text-cyan-900">
                          Catatan Dokter:
                        </span>{' '}
                        {rec.notes}
                      </div>
                    )}

                    {rec.prescription && rec.prescription.items.length > 0 && (
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                          <Pill className="h-3.5 w-3.5 text-cyan-600" />
                          Resep Obat
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {rec.prescription.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {item.medicine.name}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Aturan: {item.dosage}
                                </p>
                              </div>
                              <Badge variant="outline">
                                {item.quantity} {item.medicine.unit}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="appointments" className="space-y-3">
          {!patient.appointments || patient.appointments.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="Belum ada riwayat kunjungan"
              description="Kunjungan pasien akan tampil di sini."
            />
          ) : (
            patient.appointments.map((apt) => (
              <Card key={apt.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Antrean #{String(apt.queueNumber).padStart(2, '0')} —{' '}
                      {apt.doctor.user.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {apt.doctor.specialization} • {formatDateTime(apt.date)}
                    </p>
                    {apt.complaint && (
                      <p className="text-sm text-slate-700 mt-1">
                        Keluhan: {apt.complaint}
                      </p>
                    )}
                  </div>
                  <AppointmentStatusBadge status={apt.status} />
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Modal Edit Pasien */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Perbarui Data Pasien</DialogTitle>
            <DialogDescription>
              No. RM: {patient.medicalRecordNo}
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
                nik: nik.trim() || null,
                bpjsNo: bpjsNo.trim() || null,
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
                <Label>NIK (16 Digit)</Label>
                <Input
                  value={nik}
                  maxLength={16}
                  placeholder="3271..."
                  onChange={(e) => setNik(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>No. Kartu BPJS (13 Digit)</Label>
                <Input
                  value={bpjsNo}
                  maxLength={13}
                  placeholder="0001..."
                  onChange={(e) => setBpjsNo(e.target.value)}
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
                    <SelectItem value="NONE">Belum Diketahui</SelectItem>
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
              <Label>Alergi</Label>
              <Input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="Kosongkan jika tidak ada alergi"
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
                onClick={() => setEditOpen(false)}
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
