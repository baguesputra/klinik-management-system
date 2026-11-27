import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  Plus,
  Search,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { patientsApi } from '@/api/patients.api';
import { getApiErrorMessage } from '@/lib/axios';
import { calculateAge, formatShortDate } from '@/lib/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthStore } from '@/stores/auth.store';
import type { BloodType, Gender, Patient } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { GenderBadge } from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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

const createPatientSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z
    .string()
    .optional()
    .refine((v) => !v || v.trim() === '' || z.string().email().safeParse(v.trim()).success, {
      message: 'Email tidak valid',
    }),
  phone: z.string().optional(),
  dateOfBirth: z.string().min(1, 'Tanggal lahir wajib diisi'),
  gender: z.enum(['LAKI_LAKI', 'PEREMPUAN']),
  bloodType: z.enum(['A', 'B', 'AB', 'O', 'NONE']).optional(),
  nik: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{16}$/.test(v.trim()), {
      message: 'NIK harus tepat 16 digit angka',
    }),
  bpjsNo: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{13}$/.test(v.trim()), {
      message: 'No. Kartu BPJS harus tepat 13 digit angka',
    }),
  allergies: z.string().optional(),
  emergencyContact: z.string().optional(),
  address: z.string().optional(),
});

type CreatePatientValues = z.infer<typeof createPatientSchema>;

export function PatientsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canCreate = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(user?.role ?? '');

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [bloodFilter, setBloodFilter] = useState('ALL');
  const debouncedSearch = useDebounce(search);

  const [createOpen, setCreateOpen] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<Patient | null>(null);
  const [copied, setCopied] = useState(false);

  const patientsQuery = useQuery({
    queryKey: ['patients', page, debouncedSearch, genderFilter, bloodFilter],
    queryFn: () =>
      patientsApi.getAll({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        gender: genderFilter === 'ALL' ? undefined : (genderFilter as Gender),
        bloodType:
          bloodFilter === 'ALL' ? undefined : (bloodFilter as BloodType),
      }),
  });

  const form = useForm<CreatePatientValues>({
    resolver: zodResolver(createPatientSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      dateOfBirth: '',
      gender: 'LAKI_LAKI',
      bloodType: 'NONE',
      nik: '',
      bpjsNo: '',
      allergies: '',
      emergencyContact: '',
      address: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: patientsApi.create,
    onSuccess: (patient) => {
      toast.success('Pasien baru berhasil didaftarkan.');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setCreateOpen(false);
      form.reset();
      setCreatedPatient(patient);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleCopyCredentials = async () => {
    if (!createdPatient) return;
    const text = `No. RM: ${createdPatient.medicalRecordNo}\nNama: ${createdPatient.user.name}\nEmail: ${createdPatient.user.email}\nPassword Sementara: ${createdPatient.temporaryPassword ?? '-'}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Kredensial pasien disalin ke clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const patients = patientsQuery.data?.data ?? [];
  const pagination = patientsQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Pasien &amp; Rekam Medis"
        description="Cari berdasarkan No. RM, nama pasien, atau lihat riwayat medis lengkap."
        actions={
          canCreate && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Registrasi Pasien Baru
            </Button>
          )
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, No. Rekam Medis, email, atau telepon..."
              className="pl-9"
            />
          </div>
          <Select
            value={genderFilter}
            onValueChange={(v) => {
              setGenderFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Jenis Kelamin" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Jenis Kelamin</SelectItem>
              <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
              <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={bloodFilter}
            onValueChange={(v) => {
              setBloodFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Golongan Darah" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Gol. Darah</SelectItem>
              <SelectItem value="A">Golongan A</SelectItem>
              <SelectItem value="B">Golongan B</SelectItem>
              <SelectItem value="AB">Golongan AB</SelectItem>
              <SelectItem value="O">Golongan O</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {patientsQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : patientsQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Gagal memuat data pasien"
              message={getApiErrorMessage(patientsQuery.error)}
              onRetry={() => patientsQuery.refetch()}
            />
          </div>
        ) : patients.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={UserCheck}
              title="Data pasien tidak ditemukan"
              description="Belum ada data pasien yang sesuai dengan pencarian atau filter Anda."
            />
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {patients.map((p) => (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/patients/${p.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/patients/${p.id}`);
                    }
                  }}
                  className="p-4 space-y-2.5 hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/40 focus-visible:ring-inset cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {p.medicalRecordNo}
                      </span>
                      <p className="mt-1 font-semibold text-slate-900 truncate">
                        {p.user.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {p.user.phone || p.user.email}
                      </p>
                    </div>
                    <GenderBadge gender={p.gender} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                    <span>
                      {formatShortDate(p.dateOfBirth)} ({calculateAge(p.dateOfBirth)} thn)
                    </span>
                    {p.bloodType && (
                      <Badge variant="outline" className="text-[10px]">
                        Gol. {p.bloodType}
                      </Badge>
                    )}
                    {p.allergies && (
                      <Badge variant="destructive" className="text-[10px]">
                        <AlertTriangle className="h-3 w-3" />
                        Alergi: {p.allergies}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>No. Rekam Medis</TableHead>
                    <TableHead>Nama Pasien</TableHead>
                    <TableHead>NIK &amp; BPJS / IHS</TableHead>
                    <TableHead>Tgl Lahir &amp; Usia</TableHead>
                    <TableHead>Gender</TableHead>
                    <TableHead>Gol. Darah &amp; Alergi</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patients.map((p) => (
                    <TableRow
                      key={p.id}
                      tabIndex={0}
                      className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/40 focus-visible:ring-inset"
                      onClick={() => navigate(`/patients/${p.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/patients/${p.id}`);
                        }
                      }}
                    >
                      <TableCell>
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700">
                          {p.medicalRecordNo}
                        </span>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-slate-900">{p.user.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.user.phone || p.user.email}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-mono text-xs text-slate-700">
                          {p.nik ? `NIK: ${p.nik}` : 'NIK belum diisi'}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {p.satusehatPatientId ? (
                            <Badge variant="default" className="text-[10px]">
                              IHS Terhubung
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-slate-500">
                              Belum IHS
                            </Badge>
                          )}
                          {p.bpjsNo && (
                            <Badge
                              variant={p.bpjsStatus === 'NONAKTIF' ? 'destructive' : 'success'}
                              className="text-[10px]"
                            >
                              BPJS {p.bpjsStatus || 'Terdaftar'}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-slate-700">
                          {formatShortDate(p.dateOfBirth)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {calculateAge(p.dateOfBirth)} tahun
                        </p>
                      </TableCell>
                      <TableCell>
                        <GenderBadge gender={p.gender} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.bloodType ? (
                            <Badge variant="outline">Gol. {p.bloodType}</Badge>
                          ) : (
                            <span className="text-xs text-slate-500">-</span>
                          )}
                          {p.allergies && (
                            <Badge variant="destructive">
                              <AlertTriangle className="h-3 w-3" />
                              Alergi: {p.allergies}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/patients/${p.id}`)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Rekam Medis
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DataTablePagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Modal Registrasi Pasien */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Registrasi Pasien Baru</DialogTitle>
            <DialogDescription>
              Sistem akan otomatis membuat akun login pasien beserta Nomor Rekam
              Medis dan kata sandi sementara.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit((v) =>
              createMutation.mutate({
                name: v.name,
                email: v.email?.trim() || undefined,
                phone: v.phone || undefined,
                dateOfBirth: v.dateOfBirth,
                gender: v.gender,
                bloodType:
                  v.bloodType && v.bloodType !== 'NONE'
                    ? (v.bloodType as BloodType)
                    : undefined,
                nik: v.nik?.trim() || undefined,
                bpjsNo: v.bpjsNo?.trim() || undefined,
                allergies: v.allergies || undefined,
                emergencyContact: v.emergencyContact || undefined,
                address: v.address || undefined,
              })
            )}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nama Lengkap *</Label>
                <Input placeholder="Nama pasien" {...form.register('name')} />
                {form.formState.errors.name && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Email (Opsional)</Label>
                <Input
                  type="email"
                  placeholder="Kosongkan jika pasien belum punya email"
                  {...form.register('email')}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>NIK (16 Digit — untuk SATUSEHAT &amp; BPJS)</Label>
                <Input
                  placeholder="3271000000000001"
                  maxLength={16}
                  {...form.register('nik')}
                />
                {form.formState.errors.nik && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.nik.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>No. Kartu BPJS (13 Digit)</Label>
                <Input
                  placeholder="0001234567890"
                  maxLength={13}
                  {...form.register('bpjsNo')}
                />
                {form.formState.errors.bpjsNo && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.bpjsNo.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Tanggal Lahir *</Label>
                <Input type="date" {...form.register('dateOfBirth')} />
                {form.formState.errors.dateOfBirth && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.dateOfBirth.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Jenis Kelamin *</Label>
                <Select
                  value={form.watch('gender')}
                  onValueChange={(v) => form.setValue('gender', v as Gender)}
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
                <Select
                  value={form.watch('bloodType') ?? 'NONE'}
                  onValueChange={(v) =>
                    form.setValue('bloodType', v as CreatePatientValues['bloodType'])
                  }
                >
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>No. Telepon</Label>
                <Input placeholder="0812..." {...form.register('phone')} />
              </div>
              <div className="space-y-1.5">
                <Label>Kontak Darurat</Label>
                <Input
                  placeholder="Nama / No. HP keluarga"
                  {...form.register('emergencyContact')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Riwayat Alergi Obat / Makanan</Label>
              <Input
                placeholder="Contoh: Penisilin, Aspirin (kosongkan jika tidak ada)"
                {...form.register('allergies')}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Alamat Lengkap</Label>
              <Textarea
                rows={2}
                placeholder="Alamat tempat tinggal pasien"
                {...form.register('address')}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Mendaftarkan...' : 'Daftarkan Pasien'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Kredensial Sementara Pasien Baru */}
      <Dialog
        open={Boolean(createdPatient)}
        onOpenChange={(open) => !open && setCreatedPatient(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pasien Berhasil Didaftarkan</DialogTitle>
            <DialogDescription>
              Catat atau salin kredensial berikut untuk diserahkan kepada pasien.
              Kata sandi sementara hanya ditampilkan satu kali.
            </DialogDescription>
          </DialogHeader>
          {createdPatient && (
            <div className="space-y-3">
              <Alert variant="info" className="flex-col items-stretch gap-2">
                <div className="flex justify-between text-xs">
                  <span className="text-cyan-800">No. Rekam Medis</span>
                  <span className="font-mono font-bold text-slate-900">
                    {createdPatient.medicalRecordNo}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-cyan-800">Nama Pasien</span>
                  <span className="font-semibold text-slate-900">
                    {createdPatient.user.name}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-cyan-800">Email Login</span>
                  <span className="font-semibold text-slate-900">
                    {createdPatient.user.email}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-cyan-200/80">
                  <span className="text-xs font-semibold text-cyan-900">
                    Password Sementara
                  </span>
                  <span className="rounded-md bg-white px-2.5 py-1 font-mono text-sm font-bold text-cyan-900 shadow-2xs">
                    {createdPatient.temporaryPassword ?? '-'}
                  </span>
                </div>
              </Alert>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyCredentials}
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Salin Info Akun
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const id = createdPatient.id;
                    setCreatedPatient(null);
                    navigate(`/patients/${id}`);
                  }}
                >
                  Buka Profil Pasien
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
