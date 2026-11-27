import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  MoreHorizontal,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { usersApi } from '@/api/users.api';
import { getApiErrorMessage } from '@/lib/axios';
import { formatShortDate, ROLE_LABELS } from '@/lib/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthStore } from '@/stores/auth.store';
import type { Role, UserItem } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadOnlyBanner } from '@/components/shared/ReadOnlyBanner';
import { RoleBadge } from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ROLES: Role[] = [
  'SUPER_ADMIN',
  'ADMIN_KLINIK',
  'PERAWAT',
  'DOKTER',
  'APOTEKER',
  'KASIR',
  'PASIEN',
];

const createUserSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Format email tidak valid'),
  password: z
    .string()
    .min(8, 'Minimal 8 karakter')
    .regex(/[A-Z]/, 'Harus mengandung huruf kapital')
    .regex(/[0-9]/, 'Harus mengandung angka'),
  phone: z.string().optional(),
  role: z.enum(['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER', 'APOTEKER', 'KASIR', 'PASIEN']),
});

const editUserSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  phone: z.string().optional(),
});

export function UsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const debouncedSearch = useDebounce(search);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [roleModalUser, setRoleModalUser] = useState<UserItem | null>(null);
  const [nextRole, setNextRole] = useState<Role>('PASIEN');
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserItem | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', page, debouncedSearch, roleFilter, statusFilter],
    queryFn: () =>
      usersApi.getAll({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        role: roleFilter === 'ALL' ? undefined : (roleFilter as Role),
        isActive:
          statusFilter === 'ALL' ? undefined : (statusFilter as 'true' | 'false'),
      }),
  });

  const createForm = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: '', email: '', password: '', phone: '', role: 'ADMIN_KLINIK' },
  });

  const editForm = useForm<z.infer<typeof editUserSchema>>({
    resolver: zodResolver(editUserSchema),
  });

  const createMutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      toast.success('Pengguna baru berhasil ditambahkan.');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setCreateOpen(false);
      createForm.reset();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; phone?: string } }) =>
      usersApi.update(id, data),
    onSuccess: () => {
      toast.success('Profil pengguna berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditingUser(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const changeRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      usersApi.changeRole(id, role),
    onSuccess: () => {
      toast.success('Peran pengguna berhasil diubah.');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setRoleModalUser(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: usersApi.toggleActive,
    onSuccess: (updated) => {
      toast.success(
        updated.isActive ? 'Akun pengguna diaktifkan.' : 'Akun pengguna dinonaktifkan.'
      );
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: usersApi.delete,
    onSuccess: () => {
      toast.success('Pengguna berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setDeleteUserTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openEdit = (u: UserItem) => {
    setEditingUser(u);
    editForm.reset({ name: u.name, phone: u.phone ?? '' });
  };

  const openChangeRole = (u: UserItem) => {
    setRoleModalUser(u);
    setNextRole(u.role);
  };

  const users = usersQuery.data?.data ?? [];
  const pagination = usersQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun staf klinik, dokter, apoteker, kasir, dan pasien."
        actions={
          isSuperAdmin && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Tambah Pengguna
            </Button>
          )
        }
      />

      {!isSuperAdmin && (
        <ReadOnlyBanner message="Penambahan akun, perubahan peran, dan penonaktifan pengguna hanya dapat dilakukan oleh Super Admin." />
      )}

      {/* Filter Bar */}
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
              placeholder="Cari nama, email, atau nomor telepon..."
              className="pl-9"
            />
          </div>
          <Select
            value={roleFilter}
            onValueChange={(val) => {
              setRoleFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Peran" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Peran</SelectItem>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="true">Aktif</SelectItem>
              <SelectItem value="false">Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Users Table */}
      <Card className="overflow-hidden">
        {usersQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        ) : usersQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Gagal memuat data pengguna"
              message={getApiErrorMessage(usersQuery.error)}
              onRetry={() => usersQuery.refetch()}
            />
          </div>
        ) : users.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="Pengguna tidak ditemukan"
              description="Tidak ada pengguna yang sesuai dengan kata kunci atau filter saat ini."
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pengguna</TableHead>
                  <TableHead>Telepon</TableHead>
                  <TableHead>Peran</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Terdaftar</TableHead>
                  {isSuperAdmin && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const initials = u.name
                    .split(' ')
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase();

                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            {u.avatarUrl && <AvatarImage src={u.avatarUrl} />}
                            <AvatarFallback>{initials}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 text-xs font-medium text-cyan-600">
                                  (Anda)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{u.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600 tabular-nums">
                        {u.phone || '-'}
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={u.role} />
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.isActive ? 'success' : 'destructive'}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatShortDate(u.createdAt)}
                      </TableCell>
                      {isSuperAdmin && (
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEdit(u)}>
                                <UserCog className="h-4 w-4 text-slate-500" />
                                Edit Profil
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={isSelf}
                                onClick={() => openChangeRole(u)}
                              >
                                <Shield className="h-4 w-4 text-slate-500" />
                                Ubah Peran
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={isSelf}
                                onClick={() => toggleActiveMutation.mutate(u.id)}
                              >
                                {u.isActive ? (
                                  <>
                                    <UserX className="h-4 w-4 text-amber-600" />
                                    Nonaktifkan Akun
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-4 w-4 text-emerald-600" />
                                    Aktifkan Akun
                                  </>
                                )}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                disabled={isSelf}
                                className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                                onClick={() => setDeleteUserTarget(u)}
                              >
                                <Trash2 className="h-4 w-4" />
                                Hapus Pengguna
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <DataTablePagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Modal Tambah User */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Pengguna Baru</DialogTitle>
            <DialogDescription>
              Akun yang dibuat admin otomatis terverifikasi dan siap digunakan.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={createForm.handleSubmit((v) =>
              createMutation.mutate({
                ...v,
                phone: v.phone || undefined,
              })
            )}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input
                placeholder="Nama lengkap"
                {...createForm.register('name')}
              />
              {createForm.formState.errors.name && (
                <p className="text-xs text-rose-600">
                  {createForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="email@klinik.com"
                {...createForm.register('email')}
              />
              {createForm.formState.errors.email && (
                <p className="text-xs text-rose-600">
                  {createForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Kata Sandi</Label>
                <Input
                  type="password"
                  placeholder="Min. 8 karakter, A-Z, 0-9"
                  {...createForm.register('password')}
                />
                {createForm.formState.errors.password && (
                  <p className="text-xs text-rose-600">
                    {createForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>No. Telepon</Label>
                <Input placeholder="0812..." {...createForm.register('phone')} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Peran (Role)</Label>
              <Select
                value={createForm.watch('role')}
                onValueChange={(val) => createForm.setValue('role', val as Role)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                {createMutation.isPending ? 'Menyimpan...' : 'Simpan Pengguna'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Edit User */}
      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(open) => !open && setEditingUser(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Profil Pengguna</DialogTitle>
            <DialogDescription>{editingUser?.email}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={editForm.handleSubmit((v) => {
              if (!editingUser) return;
              updateMutation.mutate({
                id: editingUser.id,
                data: { name: v.name, phone: v.phone || undefined },
              });
            })}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input {...editForm.register('name')} />
              {editForm.formState.errors.name && (
                <p className="text-xs text-rose-600">
                  {editForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>No. Telepon</Label>
              <Input {...editForm.register('phone')} />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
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

      {/* Modal Ubah Role */}
      <Dialog
        open={Boolean(roleModalUser)}
        onOpenChange={(open) => !open && setRoleModalUser(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ubah Peran Pengguna</DialogTitle>
            <DialogDescription>
              Pilih peran baru untuk <strong>{roleModalUser?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Peran Baru</Label>
            <Select
              value={nextRole}
              onValueChange={(val) => setNextRole(val as Role)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRoleModalUser(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={changeRoleMutation.isPending}
              onClick={() =>
                roleModalUser &&
                changeRoleMutation.mutate({ id: roleModalUser.id, role: nextRole })
              }
            >
              {changeRoleMutation.isPending ? 'Menyimpan...' : 'Perbarui Peran'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteUserTarget)}
        onOpenChange={(open) => !open && setDeleteUserTarget(null)}
        title="Hapus Pengguna?"
        description={`Pengguna ${deleteUserTarget?.name} (${deleteUserTarget?.email}) akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() =>
          deleteUserTarget && deleteMutation.mutate(deleteUserTarget.id)
        }
      />
    </div>
  );
}
