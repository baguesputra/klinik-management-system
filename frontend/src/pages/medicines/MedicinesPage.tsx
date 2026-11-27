import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownUp,
  CalendarClock,
  Edit,
  PackageCheck,
  Pill,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { integrationsApi } from '@/api/integrations.api';
import { medicinesApi } from '@/api/medicines.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  formatDateTime,
  formatRupiah,
  formatShortDate,
  getLocalDateKey,
} from '@/lib/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthStore } from '@/stores/auth.store';
import type { Medicine, StockMutationType } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadOnlyBanner } from '@/components/shared/ReadOnlyBanner';
import { StatCard } from '@/components/shared/StatCard';
import { StockMutationBadge } from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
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
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

type AlertMode = 'ALL' | 'LOW_STOCK' | 'EXPIRED' | 'EXPIRING_SOON';

export function MedicinesPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'PASIEN';
  const canManage = ['SUPER_ADMIN', 'APOTEKER'].includes(role);
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'true' | 'false'>('true');
  const [alertMode, setAlertMode] = useState<AlertMode>('ALL');
  const debouncedSearch = useDebounce(search);
  const debouncedCategory = useDebounce(categoryFilter);

  const expiry90Days = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return getLocalDateKey(d);
  }, []);

  // Main Query
  const medicinesQuery = useQuery({
    queryKey: [
      'medicines',
      page,
      debouncedSearch,
      debouncedCategory,
      activeFilter,
      alertMode,
    ],
    queryFn: () =>
      medicinesApi.getAll({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        category: debouncedCategory || undefined,
        isActive: activeFilter,
        ...(alertMode === 'LOW_STOCK' && { isLowStock: 'true' }),
        ...(alertMode === 'EXPIRED' && { isExpired: 'true' }),
        ...(alertMode === 'EXPIRING_SOON' && { expiryBefore: expiry90Days }),
      }),
  });

  // Alert Counters
  const totalActiveCountQuery = useQuery({
    queryKey: ['medicines-count-active'],
    queryFn: () => medicinesApi.getAll({ limit: 1, isActive: 'true' }),
  });
  const lowStockCountQuery = useQuery({
    queryKey: ['medicines-count-low'],
    queryFn: () => medicinesApi.getAll({ limit: 1, isLowStock: 'true' }),
  });
  const expiredCountQuery = useQuery({
    queryKey: ['medicines-count-expired'],
    queryFn: () => medicinesApi.getAll({ limit: 1, isExpired: 'true' }),
  });
  const expiringCountQuery = useQuery({
    queryKey: ['medicines-count-expiring', expiry90Days],
    queryFn: () =>
      medicinesApi.getAll({ limit: 1, expiryBefore: expiry90Days }),
  });

  // Modals & Drawers
  const [formOpen, setFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [stockDrawerMed, setStockDrawerMed] = useState<Medicine | null>(null);

  // Medicine Form State
  const [medName, setMedName] = useState('');
  const [medGeneric, setMedGeneric] = useState('');
  const [medCategory, setMedCategory] = useState('');
  const [medUnit, setMedUnit] = useState('tablet');
  const [medPrice, setMedPrice] = useState('1000');
  const [medStock, setMedStock] = useState('0');
  const [medMinStock, setMedMinStock] = useState('10');
  const [medExpiry, setMedExpiry] = useState('');
  const [medDesc, setMedDesc] = useState('');
  const [medKfaCode, setMedKfaCode] = useState('');
  const [medKfaDisplay, setMedKfaDisplay] = useState('');
  const [medBpjsCode, setMedBpjsCode] = useState('');
  const [kfaSearch, setKfaSearch] = useState('');
  const [showKfaDropdown, setShowKfaDropdown] = useState(false);
  const debouncedKfaSearch = useDebounce(kfaSearch, 250);

  const kfaQuery = useQuery({
    queryKey: ['kfa-search', debouncedKfaSearch],
    queryFn: () => integrationsApi.searchKfa(debouncedKfaSearch, 10),
    enabled: formOpen,
  });

  // Stock Mutation Drawer State
  const [mutType, setMutType] = useState<StockMutationType>('MASUK');
  const [mutQty, setMutQty] = useState('10');
  const [mutReason, setMutReason] = useState('');
  const [mutPage, setMutPage] = useState(1);
  const [mutFilterType, setMutFilterType] = useState('ALL');

  const stockMutationsQuery = useQuery({
    queryKey: [
      'medicine-mutations',
      stockDrawerMed?.id,
      mutPage,
      mutFilterType,
    ],
    queryFn: () =>
      medicinesApi.getStockMutations(stockDrawerMed!.id, {
        page: mutPage,
        limit: 8,
        type:
          mutFilterType === 'ALL'
            ? undefined
            : (mutFilterType as StockMutationType),
      }),
    enabled: Boolean(stockDrawerMed),
  });

  const invalidateAllMedicineQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['medicines'] });
    queryClient.invalidateQueries({ queryKey: ['medicines-count-active'] });
    queryClient.invalidateQueries({ queryKey: ['medicines-count-low'] });
    queryClient.invalidateQueries({ queryKey: ['medicines-count-expired'] });
    queryClient.invalidateQueries({ queryKey: ['medicines-count-expiring'] });
    queryClient.invalidateQueries({ queryKey: ['sidebar-badge-lowstock'] });
  };

  const createMutation = useMutation({
    mutationFn: medicinesApi.create,
    onSuccess: () => {
      toast.success('Obat baru berhasil ditambahkan.');
      invalidateAllMedicineQueries();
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
      payload: Parameters<typeof medicinesApi.update>[1];
    }) => medicinesApi.update(id, payload),
    onSuccess: () => {
      toast.success('Data obat berhasil diperbarui.');
      invalidateAllMedicineQueries();
      setFormOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: medicinesApi.delete,
    onSuccess: () => {
      toast.success('Obat berhasil dinonaktifkan.');
      invalidateAllMedicineQueries();
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const stockMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof medicinesApi.addStockMutation>[1];
    }) => medicinesApi.addStockMutation(id, payload),
    onSuccess: (res) => {
      toast.success(
        `Mutasi stok berhasil (${res.previousStock} → ${res.currentStock}).`
      );
      setStockDrawerMed(res.medicine);
      setMutQty('10');
      setMutReason('');
      invalidateAllMedicineQueries();
      queryClient.invalidateQueries({ queryKey: ['medicine-mutations'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreateModal = () => {
    setEditingMed(null);
    setMedName('');
    setMedGeneric('');
    setMedCategory('');
    setMedUnit('tablet');
    setMedPrice('1000');
    setMedStock('0');
    setMedMinStock('10');
    setMedExpiry('');
    setMedDesc('');
    setMedKfaCode('');
    setMedKfaDisplay('');
    setMedBpjsCode('');
    setKfaSearch('');
    setFormOpen(true);
  };

  const openEditModal = (m: Medicine) => {
    setEditingMed(m);
    setMedName(m.name);
    setMedGeneric(m.genericName ?? '');
    setMedCategory(m.category);
    setMedUnit(m.unit);
    setMedPrice(String(Number(m.price)));
    setMedStock(String(m.stock));
    setMedMinStock(String(m.minStock));
    setMedExpiry(m.expiryDate ? m.expiryDate.slice(0, 10) : '');
    setMedDesc(m.description ?? '');
    setMedKfaCode(m.kfaCode ?? '');
    setMedKfaDisplay(m.kfaDisplay ?? '');
    setMedBpjsCode(m.bpjsMedicineCode ?? '');
    setKfaSearch('');
    setFormOpen(true);
  };

  const handleMedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (medName.trim().length < 2 || medCategory.trim().length < 2) {
      toast.error('Nama dan kategori obat minimal 2 karakter.');
      return;
    }
    const price = Number(medPrice);
    if (!price || price <= 0) {
      toast.error('Harga obat harus lebih dari 0.');
      return;
    }

    if (editingMed) {
      updateMutation.mutate({
        id: editingMed.id,
        payload: {
          name: medName.trim(),
          genericName: medGeneric.trim() || undefined,
          category: medCategory.trim(),
          unit: medUnit.trim(),
          price,
          minStock: Math.max(0, Number(medMinStock || 0)),
          expiryDate: medExpiry || undefined,
          description: medDesc.trim() || undefined,
          kfaCode: medKfaCode.trim() || null,
          kfaDisplay: medKfaDisplay.trim() || null,
          bpjsMedicineCode: medBpjsCode.trim() || null,
        },
      });
    } else {
      createMutation.mutate({
        name: medName.trim(),
        genericName: medGeneric.trim() || undefined,
        category: medCategory.trim(),
        unit: medUnit.trim(),
        price,
        stock: Math.max(0, Number(medStock || 0)),
        minStock: Math.max(0, Number(medMinStock || 0)),
        expiryDate: medExpiry || undefined,
        description: medDesc.trim() || undefined,
        kfaCode: medKfaCode.trim() || undefined,
        kfaDisplay: medKfaDisplay.trim() || undefined,
        bpjsMedicineCode: medBpjsCode.trim() || undefined,
      });
    }
  };

  const previewStockDelta = useMemo(() => {
    const qty = parseInt(mutQty, 10);
    if (Number.isNaN(qty)) return 0;
    if (mutType === 'MASUK') return qty;
    if (mutType === 'KELUAR') return -qty;
    return qty;
  }, [mutQty, mutType]);

  const predictedNewStock = (stockDrawerMed?.stock ?? 0) + previewStockDelta;

  const handleStockMutationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockDrawerMed) return;
    const qty = parseInt(mutQty, 10);
    if (!qty || qty === 0) {
      toast.error('Jumlah mutasi tidak boleh 0.');
      return;
    }
    if ((mutType === 'MASUK' || mutType === 'KELUAR') && qty < 0) {
      toast.error('Untuk MASUK atau KELUAR, isi jumlah dengan angka positif.');
      return;
    }
    if (predictedNewStock < 0) {
      toast.error('Stok akhir tidak boleh kurang dari 0.');
      return;
    }
    if (mutReason.trim().length < 3) {
      toast.error('Alasan mutasi minimal 3 karakter.');
      return;
    }
    stockMutation.mutate({
      id: stockDrawerMed.id,
      payload: {
        type: mutType,
        quantity: qty,
        reason: mutReason.trim(),
      },
    });
  };

  const medicines = medicinesQuery.data?.data ?? [];
  const pagination = medicinesQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farmasi &amp; Inventaris Obat"
        description="Pantau stok obat, peringatan stok menipis & kadaluarsa, serta catat riwayat mutasi stok."
        actions={
          canManage && (
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Tambah Obat Baru
            </Button>
          )
        }
      />

      {!canManage && (
        <ReadOnlyBanner message="Anda melihat katalog obat dalam mode baca saja. Penambahan obat dan mutasi stok dikelola oleh Apoteker atau Super Admin." />
      )}

      {/* Interactive Alert KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Obat Aktif"
          value={totalActiveCountQuery.data?.pagination.total ?? 0}
          subtitle="Klik untuk tampilkan semua"
          icon={PackageCheck}
          tone="cyan"
          active={alertMode === 'ALL'}
          onClick={() => {
            setAlertMode('ALL');
            setPage(1);
          }}
        />
        <StatCard
          title="Stok Menipis"
          value={lowStockCountQuery.data?.pagination.total ?? 0}
          subtitle="Stok <= batas minimum"
          icon={AlertTriangle}
          tone="amber"
          active={alertMode === 'LOW_STOCK'}
          onClick={() => {
            setAlertMode((m) => (m === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK'));
            setPage(1);
          }}
        />
        <StatCard
          title="Sudah Kadaluarsa"
          value={expiredCountQuery.data?.pagination.total ?? 0}
          subtitle="Perlu segera ditarik"
          icon={AlertTriangle}
          tone="rose"
          active={alertMode === 'EXPIRED'}
          onClick={() => {
            setAlertMode((m) => (m === 'EXPIRED' ? 'ALL' : 'EXPIRED'));
            setPage(1);
          }}
        />
        <StatCard
          title="Kadaluarsa ≤ 90 Hari"
          value={expiringCountQuery.data?.pagination.total ?? 0}
          subtitle="Pantau prioritas FIFO"
          icon={CalendarClock}
          tone="indigo"
          active={alertMode === 'EXPIRING_SOON'}
          onClick={() => {
            setAlertMode((m) =>
              m === 'EXPIRING_SOON' ? 'ALL' : 'EXPIRING_SOON'
            );
            setPage(1);
          }}
        />
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama obat atau nama generik..."
              className="pl-9"
            />
          </div>
          <Input
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter kategori (mis. Antibiotik)..."
          />
          <Select
            value={activeFilter}
            onValueChange={(v) => {
              setActiveFilter(v as 'true' | 'false');
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Obat Aktif</SelectItem>
              <SelectItem value="false">Obat Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Medicines Table */}
      <Card className="overflow-hidden">
        {medicinesQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : medicinesQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Gagal memuat katalog obat"
              message={getApiErrorMessage(medicinesQuery.error)}
              onRetry={() => medicinesQuery.refetch()}
            />
          </div>
        ) : medicines.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Pill}
              title="Obat tidak ditemukan"
              description="Tidak ada data obat yang sesuai dengan filter saat ini."
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Obat</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Harga Satuan</TableHead>
                  <TableHead>Stok</TableHead>
                  <TableHead>Kadaluarsa</TableHead>
                  {canManage && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {medicines.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <p className="font-semibold text-slate-900">{m.name}</p>
                      <p className="text-xs text-slate-500">
                        {m.genericName || '-'}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {m.kfaCode ? (
                          <Badge variant="default" className="text-[10px] font-mono">
                            KFA: {m.kfaCode}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-slate-400">
                            Belum KFA
                          </Badge>
                        )}
                        {m.bpjsMedicineCode && (
                          <Badge variant="indigo" className="text-[10px] font-mono">
                            BPJS: {m.bpjsMedicineCode}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{m.category}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatRupiah(m.price)}
                      <span className="text-xs font-normal text-slate-400">
                        /{m.unit}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold tabular-nums ${
                            m.isLowStock ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {m.stock} {m.unit}
                        </span>
                        {m.isLowStock && (
                          <Badge variant="warning">Min: {m.minStock}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-slate-600">
                          {m.expiryDate ? formatShortDate(m.expiryDate) : '-'}
                        </span>
                        {m.isExpired && (
                          <Badge variant="destructive">Kadaluarsa</Badge>
                        )}
                      </div>
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setMutPage(1);
                            setMutFilterType('ALL');
                            setStockDrawerMed(m);
                          }}
                        >
                          <ArrowDownUp className="h-3.5 w-3.5" />
                          Mutasi Stok
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditModal(m)}
                          title="Edit obat"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {isSuperAdmin && m.isActive && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => setDeleteTarget(m)}
                            title="Nonaktifkan obat"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataTablePagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Modal Tambah / Edit Obat */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingMed ? 'Edit Data Obat' : 'Tambah Obat Baru'}
            </DialogTitle>
            <DialogDescription>
              Lengkapi informasi master obat untuk keperluan resep dokter dan stok
              farmasi.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleMedSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nama Obat *</Label>
                <Input
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="Paracetamol 500mg"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nama Generik</Label>
                <Input
                  value={medGeneric}
                  onChange={(e) => setMedGeneric(e.target.value)}
                  placeholder="Paracetamol"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Kategori *</Label>
                <Input
                  value={medCategory}
                  onChange={(e) => setMedCategory(e.target.value)}
                  placeholder="Analgesik"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Satuan *</Label>
                <Input
                  value={medUnit}
                  onChange={(e) => setMedUnit(e.target.value)}
                  placeholder="tablet / kapsul / ml"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Harga Satuan (Rp) *</Label>
                <Input
                  type="number"
                  min={1}
                  value={medPrice}
                  onChange={(e) => setMedPrice(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {!editingMed && (
                <div className="space-y-1.5">
                  <Label>Stok Awal</Label>
                  <Input
                    type="number"
                    min={0}
                    value={medStock}
                    onChange={(e) => setMedStock(e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Batas Stok Minimum</Label>
                <Input
                  type="number"
                  min={0}
                  value={medMinStock}
                  onChange={(e) => setMedMinStock(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Kadaluarsa</Label>
                <Input
                  type="date"
                  value={medExpiry}
                  onChange={(e) => setMedExpiry(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-xl border border-cyan-200/80 bg-cyan-50/40 p-3.5 space-y-3 relative">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase text-cyan-900">
                  Pemetaan Katalog KFA SATUSEHAT &amp; Obat BPJS
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    className="pl-8 bg-white text-xs"
                    placeholder="Cari kode KFA / zat aktif (misal: Paracetamol, Amoxicillin, 9200...)"
                    value={kfaSearch}
                    onFocus={() => setShowKfaDropdown(true)}
                    onBlur={() => setTimeout(() => setShowKfaDropdown(false), 180)}
                    onChange={(e) => {
                      setKfaSearch(e.target.value);
                      setShowKfaDropdown(true);
                    }}
                  />
                </div>
                {showKfaDropdown && (kfaQuery.data?.length ?? 0) > 0 && (
                  <div className="absolute left-3 right-3 z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg p-1">
                    {(kfaQuery.data ?? []).map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setMedKfaCode(item.code);
                          setMedKfaDisplay(item.display);
                          if (!medGeneric && item.genericName) setMedGeneric(item.genericName);
                          if (!medName) setMedName(item.display);
                          if (item.unit) setMedUnit(item.unit);
                          setKfaSearch('');
                          setShowKfaDropdown(false);
                        }}
                        className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs hover:bg-cyan-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-medium text-slate-800 truncate">
                          {item.display}
                        </span>
                        <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                          {item.code}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Kode KFA</Label>
                  <Input
                    className="bg-white font-mono text-xs"
                    value={medKfaCode}
                    onChange={(e) => setMedKfaCode(e.target.value)}
                    placeholder="92001001"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Nama Standar KFA</Label>
                  <Input
                    className="bg-white text-xs"
                    value={medKfaDisplay}
                    onChange={(e) => setMedKfaDisplay(e.target.value)}
                    placeholder="Nama KFA"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Kode Obat BPJS</Label>
                  <Input
                    className="bg-white font-mono text-xs"
                    value={medBpjsCode}
                    onChange={(e) => setMedBpjsCode(e.target.value)}
                    placeholder="Opsional"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Deskripsi / Keterangan</Label>
              <Textarea
                rows={2}
                value={medDesc}
                onChange={(e) => setMedDesc(e.target.value)}
                placeholder="Indikasi atau keterangan penyimpanan..."
              />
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
                  : 'Simpan Data Obat'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Drawer Mutasi & Riwayat Stok */}
      <Sheet
        open={Boolean(stockDrawerMed)}
        onOpenChange={(open) => !open && setStockDrawerMed(null)}
      >
        <SheetContent className="max-w-xl">
          <SheetHeader>
            <SheetTitle>{stockDrawerMed?.name}</SheetTitle>
            <SheetDescription>
              {stockDrawerMed?.category} • Satuan: {stockDrawerMed?.unit} • Min.
              Stok: {stockDrawerMed?.minStock}
            </SheetDescription>
          </SheetHeader>
          <SheetBody className="space-y-6">
            {stockDrawerMed && (
              <>
                <div className="rounded-2xl bg-slate-900 p-4 text-white flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-300">Stok Tersedia Saat Ini</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">
                      {stockDrawerMed.stock} {stockDrawerMed.unit}
                    </p>
                  </div>
                  <Badge
                    variant={stockDrawerMed.isLowStock ? 'warning' : 'success'}
                  >
                    {stockDrawerMed.isLowStock ? 'Stok Menipis' : 'Stok Aman'}
                  </Badge>
                </div>

                {/* Form Mutasi Cepat */}
                <form
                  onSubmit={handleStockMutationSubmit}
                  className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/70"
                >
                  <p className="text-sm font-bold text-slate-900">
                    Catat Mutasi Stok Baru
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Jenis Mutasi</Label>
                      <Select
                        value={mutType}
                        onValueChange={(v) => setMutType(v as StockMutationType)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="MASUK">Stok Masuk (+)</SelectItem>
                          <SelectItem value="KELUAR">Stok Keluar (-)</SelectItem>
                          <SelectItem value="ADJUSTMENT">
                            Penyesuaian (+/-)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Jumlah ({stockDrawerMed.unit})</Label>
                      <Input
                        type="number"
                        value={mutQty}
                        onChange={(e) => setMutQty(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Alasan / Keterangan *</Label>
                    <Input
                      value={mutReason}
                      onChange={(e) => setMutReason(e.target.value)}
                      placeholder="Contoh: Restock dari PBF / Stok opname"
                      required
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs">
                    <span className="text-slate-500">Prediksi Stok Akhir:</span>
                    <span
                      className={`font-bold tabular-nums ${
                        predictedNewStock < 0
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {stockDrawerMed.stock} → {predictedNewStock}{' '}
                      {stockDrawerMed.unit}
                    </span>
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={stockMutation.isPending || predictedNewStock < 0}
                  >
                    {stockMutation.isPending
                      ? 'Menyimpan...'
                      : 'Simpan Mutasi Stok'}
                  </Button>
                </form>

                {/* Riwayat Mutasi */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900">
                      Riwayat Mutasi Stok
                    </h4>
                    <Select
                      value={mutFilterType}
                      onValueChange={(v) => {
                        setMutFilterType(v);
                        setMutPage(1);
                      }}
                    >
                      <SelectTrigger className="w-40 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Semua Jenis</SelectItem>
                        <SelectItem value="MASUK">Stok Masuk</SelectItem>
                        <SelectItem value="KELUAR">Stok Keluar</SelectItem>
                        <SelectItem value="ADJUSTMENT">Penyesuaian</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {stockMutationsQuery.isLoading ? (
                    <Skeleton className="h-32 w-full" />
                  ) : (stockMutationsQuery.data?.data ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6 border border-dashed border-slate-200 rounded-xl">
                      Belum ada riwayat mutasi stok.
                    </p>
                  ) : (
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="divide-y divide-slate-100">
                        {stockMutationsQuery.data?.data.map((m) => (
                          <div
                            key={m.id}
                            className="p-3 flex items-start justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <StockMutationBadge type={m.type} />
                                <span className="text-xs text-slate-400">
                                  {formatDateTime(m.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-600">
                                {m.reason || '-'}
                              </p>
                            </div>
                            <span className="font-bold tabular-nums shrink-0 text-slate-900">
                              {m.type === 'MASUK'
                                ? `+${m.quantity}`
                                : m.type === 'KELUAR'
                                  ? `-${m.quantity}`
                                  : m.quantity > 0
                                    ? `+${m.quantity}`
                                    : m.quantity}
                            </span>
                          </div>
                        ))}
                      </div>
                      <DataTablePagination
                        pagination={stockMutationsQuery.data?.pagination}
                        onPageChange={setMutPage}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Nonaktifkan Obat?"
        description={`Obat ${deleteTarget?.name} akan dinonaktifkan dari daftar resep aktif.`}
        confirmLabel="Ya, Nonaktifkan"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
