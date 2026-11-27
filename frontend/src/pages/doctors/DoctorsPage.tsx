import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  Edit,
  Eye,
  LayoutGrid,
  List,
  Phone,
  Plus,
  Search,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { doctorsApi } from '@/api/doctors.api';
import { integrationsApi } from '@/api/integrations.api';
import { usersApi } from '@/api/users.api';
import { getApiErrorMessage } from '@/lib/axios';
import { DAY_LABELS_ID, DAYS_ORDER, formatDateTime, formatRupiah } from '@/lib/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthStore } from '@/stores/auth.store';
import type { DayOfWeek, Doctor, DoctorSchedule } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadOnlyBanner } from '@/components/shared/ReadOnlyBanner';
import { AppointmentStatusBadge } from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

const DEFAULT_SCHEDULE: DoctorSchedule = {
  monday: ['08:00', '16:00'],
  tuesday: ['08:00', '16:00'],
  wednesday: ['08:00', '16:00'],
  thursday: ['08:00', '16:00'],
  friday: ['08:00', '15:00'],
};

export function DoctorsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const debouncedSearch = useDebounce(search);

  const [detailDoctorId, setDetailDoctorId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Doctor | null>(null);

  // Form states
  const [selectedUserId, setSelectedUserId] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [consultFee, setConsultFee] = useState('150000');
  const [nik, setNik] = useState('');
  const [poliId, setPoliId] = useState('NONE');
  const [bpjsDoctorCode, setBpjsDoctorCode] = useState('');
  const [schedule, setSchedule] = useState<DoctorSchedule>(DEFAULT_SCHEDULE);

  const polisQuery = useQuery({
    queryKey: ['polis'],
    queryFn: integrationsApi.getPolis,
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors', page, debouncedSearch],
    queryFn: () =>
      doctorsApi.getAll({
        page,
        limit: 12,
        search: debouncedSearch || undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['doctor-detail', detailDoctorId],
    queryFn: () => doctorsApi.getById(detailDoctorId!),
    enabled: Boolean(detailDoctorId),
  });

  const candidateUsersQuery = useQuery({
    queryKey: ['candidate-doctor-users'],
    queryFn: () => usersApi.getAll({ limit: 100 }),
    enabled: isSuperAdmin && formOpen && !editingDoctor,
  });

  const availableUsers = useMemo(() => {
    const all = candidateUsersQuery.data?.data ?? [];
    // Prioritize users with role DOKTER or without existing doctor profile
    return all.filter((u) => !u.doctor);
  }, [candidateUsersQuery.data]);

  const createMutation = useMutation({
    mutationFn: doctorsApi.create,
    onSuccess: () => {
      toast.success('Profil dokter berhasil dibuat.');
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setFormOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof doctorsApi.update>[1];
    }) => doctorsApi.update(id, payload),
    onSuccess: () => {
      toast.success('Profil dan jadwal dokter berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-detail'] });
      setFormOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: doctorsApi.delete,
    onSuccess: () => {
      toast.success('Profil dokter berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const lookupIhsMutation = useMutation({
    mutationFn: ({ docNik, doctorId }: { docNik: string; doctorId: string }) =>
      integrationsApi.lookupPractitioner({ nik: docNik, doctorId }),
    onSuccess: (res) => {
      toast.success(`IHS Nakes SATUSEHAT: ${res.satusehatPractitionerId}`);
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-detail'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreateModal = () => {
    setEditingDoctor(null);
    setSelectedUserId('');
    setSpecialization('');
    setLicenseNumber('');
    setConsultFee('150000');
    setNik('');
    setPoliId('NONE');
    setBpjsDoctorCode('');
    setSchedule(DEFAULT_SCHEDULE);
    setFormOpen(true);
  };

  const openEditModal = (doc: Doctor) => {
    setEditingDoctor(doc);
    setSelectedUserId(doc.user.id);
    setSpecialization(doc.specialization);
    setLicenseNumber(doc.licenseNumber);
    setConsultFee(String(Number(doc.consultFee ?? 150000)));
    setNik(doc.nik ?? '');
    setPoliId(doc.poliId ?? 'NONE');
    setBpjsDoctorCode(doc.bpjsDoctorCode ?? '');
    setSchedule(doc.schedule ?? DEFAULT_SCHEDULE);
    setFormOpen(true);
  };

  const toggleDay = (day: DayOfWeek, enabled: boolean) => {
    setSchedule((prev) => {
      const next = { ...prev };
      if (enabled) {
        next[day] = ['08:00', '16:00'];
      } else {
        delete next[day];
      }
      return next;
    });
  };

  const updateDayTime = (day: DayOfWeek, idx: 0 | 1, val: string) => {
    setSchedule((prev) => {
      const current = prev[day] ?? ['08:00', '16:00'];
      const updated: [string, string] =
        idx === 0 ? [val, current[1]] : [current[0], val];
      return { ...prev, [day]: updated };
    });
  };

  const applyPreset = (preset: 'weekdays' | 'mon_sat') => {
    if (preset === 'weekdays') {
      setSchedule({
        monday: ['08:00', '16:00'],
        tuesday: ['08:00', '16:00'],
        wednesday: ['08:00', '16:00'],
        thursday: ['08:00', '16:00'],
        friday: ['08:00', '15:00'],
      });
    } else {
      setSchedule({
        monday: ['08:00', '16:00'],
        tuesday: ['08:00', '16:00'],
        wednesday: ['08:00', '16:00'],
        thursday: ['08:00', '16:00'],
        friday: ['08:00', '15:00'],
        saturday: ['08:00', '12:00'],
      });
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoctor && !selectedUserId) {
      toast.error('Pilih akun pengguna terlebih dahulu.');
      return;
    }
    if (specialization.trim().length < 3 || licenseNumber.trim().length < 3) {
      toast.error('Spesialisasi dan nomor SIP minimal 3 karakter.');
      return;
    }
    const activeDays = Object.entries(schedule);
    if (activeDays.length === 0) {
      toast.error('Jadwal praktek wajib memiliki minimal 1 hari aktif.');
      return;
    }
    for (const [day, times] of activeDays) {
      if (!times || times[0] >= times[1]) {
        toast.error(
          `Jam buka harus lebih awal dari jam tutup pada hari ${
            DAY_LABELS_ID[day as DayOfWeek]
          }.`
        );
        return;
      }
    }

    const feeNum = Math.max(0, Number(consultFee || 0));
    const cleanNik = nik.trim();
    if (cleanNik && !/^\d{16}$/.test(cleanNik)) {
      toast.error('NIK dokter harus tepat 16 digit angka.');
      return;
    }

    if (editingDoctor) {
      updateMutation.mutate({
        id: editingDoctor.id,
        payload: {
          specialization: specialization.trim(),
          licenseNumber: licenseNumber.trim(),
          consultFee: feeNum,
          nik: cleanNik || null,
          poliId: poliId !== 'NONE' ? poliId : null,
          bpjsDoctorCode: bpjsDoctorCode.trim() || null,
          schedule,
        },
      });
    } else {
      createMutation.mutate({
        userId: selectedUserId,
        specialization: specialization.trim(),
        licenseNumber: licenseNumber.trim(),
        consultFee: feeNum,
        nik: cleanNik || undefined,
        poliId: poliId !== 'NONE' ? poliId : undefined,
        bpjsDoctorCode: bpjsDoctorCode.trim() || undefined,
        schedule,
      });
    }
  };

  const doctors = doctorsQuery.data?.data ?? [];
  const pagination = doctorsQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dokter &amp; Jadwal Praktek"
        description="Direktori dokter klinik, spesialisasi, tarif konsultasi, dan jadwal praktek mingguan."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-md p-1.5 cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-cyan-50 text-cyan-700'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                aria-label="Tampilan kartu"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded-md p-1.5 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-cyan-50 text-cyan-700'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                aria-label="Tampilan tabel"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
            {isSuperAdmin && (
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Tambah Dokter
              </Button>
            )}
          </div>
        }
      />

      {!isSuperAdmin && user?.role !== 'PASIEN' && (
        <ReadOnlyBanner message="Daftar ini bersifat referensi jadwal praktek. Penambahan dokter dan perubahan jadwal hanya dikelola oleh Super Admin." />
      )}

      {/* Search Bar */}
      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama dokter, spesialisasi, atau No. SIP..."
            className="pl-9"
          />
        </div>
      </Card>

      {doctorsQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52 w-full rounded-xl" />
          ))}
        </div>
      ) : doctorsQuery.isError ? (
        <ErrorState
          title="Gagal memuat data dokter"
          message={getApiErrorMessage(doctorsQuery.error)}
          onRetry={() => doctorsQuery.refetch()}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="Belum ada data dokter"
          description="Tidak ditemukan dokter yang cocok dengan pencarian Anda."
        />
      ) : viewMode === 'grid' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {doctors.map((doc) => {
              const activeDays = DAYS_ORDER.filter((d) => Boolean(doc.schedule?.[d]));
              return (
                <Card
                  key={doc.id}
                  className="hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                          <Stethoscope className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 truncate">
                            {doc.user.name}
                          </h3>
                          <p className="text-xs font-medium text-cyan-700 truncate">
                            {doc.specialization}
                          </p>
                          <p className="mt-0.5 text-[11px] font-mono text-slate-400">
                            {doc.licenseNumber}
                          </p>
                        </div>
                      </div>
                      <Badge variant={doc.user.isActive ? 'success' : 'secondary'}>
                        {doc.user.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
                      <span className="text-slate-500 text-xs">Biaya Konsultasi</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatRupiah(doc.consultFee)}
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Hari Praktek
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeDays.map((day) => (
                          <span
                            key={day}
                            className="inline-flex items-center gap-1 rounded-md border border-cyan-200/80 bg-cyan-50/70 px-2 py-0.5 text-[11px] font-semibold text-cyan-800"
                          >
                            {DAY_LABELS_ID[day]}
                            <span className="text-cyan-600 font-normal tabular-nums">
                              {doc.schedule[day]?.[0]}–{doc.schedule[day]?.[1]}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </CardContent>

                  <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 bg-slate-50/50 rounded-b-xl">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDetailDoctorId(doc.id)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Detail &amp; Antrean
                    </Button>
                    {isSuperAdmin && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditModal(doc)}
                          title="Edit dokter"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => setDeleteTarget(doc)}
                          title="Hapus profil dokter"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
          <Card className="overflow-hidden">
            <DataTablePagination pagination={pagination} onPageChange={setPage} />
          </Card>
        </>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dokter</TableHead>
                <TableHead>No. SIP</TableHead>
                <TableHead>Tarif Konsultasi</TableHead>
                <TableHead>Jadwal Praktek</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <p className="font-semibold text-slate-900">{doc.user.name}</p>
                    <p className="text-xs text-cyan-700">{doc.specialization}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {doc.licenseNumber}
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {formatRupiah(doc.consultFee)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {DAYS_ORDER.filter((d) => Boolean(doc.schedule?.[d])).map(
                        (d) => (
                          <Badge key={d} variant="outline" className="text-[11px]">
                            {DAY_LABELS_ID[d].slice(0, 3)}
                          </Badge>
                        )
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDetailDoctorId(doc.id)}
                    >
                      Detail
                    </Button>
                    {isSuperAdmin && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditModal(doc)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => setDeleteTarget(doc)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataTablePagination pagination={pagination} onPageChange={setPage} />
        </Card>
      )}

      {/* Detail Sheet */}
      <Sheet
        open={Boolean(detailDoctorId)}
        onOpenChange={(open) => !open && setDetailDoctorId(null)}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {detailQuery.data?.user.name || 'Detail Dokter'}
            </SheetTitle>
            <SheetDescription>
              {detailQuery.data?.specialization} •{' '}
              {detailQuery.data?.licenseNumber}
            </SheetDescription>
          </SheetHeader>
          <SheetBody className="space-y-6">
            {detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : (
              detailQuery.data && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <p className="text-xs text-slate-500">Biaya Konsultasi</p>
                      <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                        {formatRupiah(detailQuery.data.consultFee)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <p className="text-xs text-slate-500">Kontak</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-cyan-600" />
                        {detailQuery.data.user.phone || '-'}
                      </p>
                    </div>
                  </div>

                  {/* Mapping Poli, IHS Nakes SATUSEHAT & Kode BPJS HFIS */}
                  <div className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyan-900">
                        Integrasi Poli, SATUSEHAT &amp; BPJS HFIS
                      </p>
                      {(isSuperAdmin || user?.role === 'ADMIN_KLINIK') && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!detailQuery.data.nik || lookupIhsMutation.isPending}
                          onClick={() =>
                            detailQuery.data.nik &&
                            lookupIhsMutation.mutate({
                              docNik: detailQuery.data.nik,
                              doctorId: detailQuery.data.id,
                            })
                          }
                        >
                          {lookupIhsMutation.isPending ? 'Lookup IHS...' : 'Lookup IHS Nakes'}
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-slate-500">Poli Praktek</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {detailQuery.data.poli
                            ? `${detailQuery.data.poli.name} (${detailQuery.data.poli.bpjsPoliCode || detailQuery.data.poli.code})`
                            : 'Belum dipetakan'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Kode Dokter BPJS (HFIS)</p>
                        <p className="mt-0.5 font-mono font-semibold text-slate-900">
                          {detailQuery.data.bpjsDoctorCode || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">NIK Nakes (16 Digit)</p>
                        <p className="mt-0.5 font-mono font-semibold text-slate-900">
                          {detailQuery.data.nik || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">IHS Practitioner ID</p>
                        <p className="mt-0.5 font-mono font-semibold text-cyan-800">
                          {detailQuery.data.satusehatPractitionerId || 'Belum lookup'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-cyan-600" />
                      Jadwal Praktek Mingguan
                    </h4>
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {DAYS_ORDER.map((day) => {
                        const slot = detailQuery.data?.schedule?.[day];
                        return (
                          <div
                            key={day}
                            className="flex items-center justify-between px-4 py-2.5 text-sm"
                          >
                            <span className="font-medium text-slate-700">
                              {DAY_LABELS_ID[day]}
                            </span>
                            {slot ? (
                              <span className="font-semibold text-cyan-700 tabular-nums">
                                {slot[0]} – {slot[1]} WIB
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">Libur</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {detailQuery.data.appointments && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-cyan-600" />
                        Antrean Aktif ({detailQuery.data.appointments.length})
                      </h4>
                      {detailQuery.data.appointments.length === 0 ? (
                        <p className="text-sm text-slate-500 rounded-xl border border-dashed border-slate-200 p-4 text-center">
                          Tidak ada antrean aktif untuk dokter ini.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {detailQuery.data.appointments.map((apt) => (
                            <div
                              key={apt.id}
                              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">
                                  #{String(apt.queueNumber).padStart(2, '0')} —{' '}
                                  {apt.patient.user.name}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {formatDateTime(apt.date)}
                                </p>
                              </div>
                              <AppointmentStatusBadge status={apt.status} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Modal Tambah / Edit Dokter + Visual Schedule Builder */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingDoctor ? 'Edit Profil &amp; Jadwal Dokter' : 'Tambah Profil Dokter'}
            </DialogTitle>
            <DialogDescription>
              Atur spesialisasi, nomor SIP, tarif konsultasi, serta jadwal praktek
              harian secara visual.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4">
            {!editingDoctor && (
              <div className="space-y-1.5">
                <Label>Pilih Akun Pengguna</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih pengguna yang akan dijadikan dokter..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers.length === 0 ? (
                      <SelectItem value="_none" disabled>
                        Tidak ada pengguna tersedia
                      </SelectItem>
                    ) : (
                      availableUsers.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name} ({u.email}) — {u.role}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Poli Praktek</Label>
                <Select value={poliId} onValueChange={setPoliId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Poli" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Belum Dipilih</SelectItem>
                    {(polisQuery.data ?? []).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({p.bpjsPoliCode || p.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>NIK Dokter (16 Digit)</Label>
                <Input
                  value={nik}
                  maxLength={16}
                  onChange={(e) => setNik(e.target.value)}
                  placeholder="3271..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kode Dokter HFIS BPJS</Label>
                <Input
                  value={bpjsDoctorCode}
                  onChange={(e) => setBpjsDoctorCode(e.target.value)}
                  placeholder="DR001"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Spesialisasi</Label>
                <Input
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="Contoh: Dokter Umum"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nomor SIP</Label>
                <Input
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="SIP-DU-004-2026"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tarif Konsultasi (Rp)</Label>
                <Input
                  type="number"
                  min={0}
                  step={5000}
                  value={consultFee}
                  onChange={(e) => setConsultFee(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Visual Schedule Builder */}
            <div className="space-y-2.5 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-sm font-bold text-slate-800">
                  Jadwal Praktek Mingguan
                </Label>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyPreset('weekdays')}
                  >
                    Preset Sen–Jum
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyPreset('mon_sat')}
                  >
                    Preset Sen–Sab
                  </Button>
                </div>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40">
                {DAYS_ORDER.map((day) => {
                  const slot = schedule[day];
                  const isActive = Boolean(slot);
                  return (
                    <div
                      key={day}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-32">
                        <Switch
                          checked={isActive}
                          onCheckedChange={(checked) => toggleDay(day, checked)}
                        />
                        <span
                          className={`text-sm font-medium ${
                            isActive ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {DAY_LABELS_ID[day]}
                        </span>
                      </div>

                      {isActive && slot ? (
                        <div className="flex items-center gap-2">
                          <Input
                            type="time"
                            value={slot[0]}
                            onChange={(e) => updateDayTime(day, 0, e.target.value)}
                            className="h-8 w-32 text-xs tabular-nums"
                          />
                          <span className="text-xs text-slate-400">s/d</span>
                          <Input
                            type="time"
                            value={slot[1]}
                            onChange={(e) => updateDayTime(day, 1, e.target.value)}
                            className="h-8 w-32 text-xs tabular-nums"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          Tidak praktek
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending
                  ? 'Menyimpan...'
                  : editingDoctor
                    ? 'Simpan Perubahan'
                    : 'Buat Profil Dokter'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Profil Dokter?"
        description={`Profil dokter ${deleteTarget?.user.name} akan dihapus. Pastikan tidak ada antrean aktif pada dokter ini.`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
