import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardList,
  Edit,
  Minus,
  PackageCheck,
  Play,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { doctorsApi } from '@/api/doctors.api';
import { integrationsApi } from '@/api/integrations.api';
import { medicinesApi } from '@/api/medicines.api';
import { prescriptionsApi } from '@/api/prescriptions.api';
import { getApiErrorMessage } from '@/lib/axios';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import type { Prescription, PrescriptionStatus } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadOnlyBanner } from '@/components/shared/ReadOnlyBanner';
import { PrescriptionStatusBadge } from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'MENUNGGU', label: 'Menunggu' },
  { value: 'DIPROSES', label: 'Sedang Diproses' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: 'DIAMBIL_SEBAGIAN', label: 'Diambil Sebagian' },
  { value: 'TIDAK_DIAMBIL', label: 'Tidak Diambil' },
];

export function PrescriptionsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'APOTEKER';
  const canDispense = ['SUPER_ADMIN', 'APOTEKER'].includes(role);
  const isDoctor = role === 'DOKTER';

  const [page, setPage] = useState(1);
  const [statusTab, setStatusTab] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [dispenseTarget, setDispenseTarget] = useState<Prescription | null>(null);
  const [dispenseQtyMap, setDispenseQtyMap] = useState<Record<string, number>>({});
  const [cancelTarget, setCancelTarget] = useState<Prescription | null>(null);

  // Edit modal for Doctor (status MENUNGGU)
  const [editTarget, setEditTarget] = useState<Prescription | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editItems, setEditItems] = useState<
    Array<{ medicineId: string; quantity: number; dosage: string; notes: string }>
  >([]);

  const myDoctorQuery = useQuery({
    queryKey: ['doctor-me'],
    queryFn: doctorsApi.getMe,
    enabled: isDoctor,
  });

  const rxQuery = useQuery({
    queryKey: ['prescriptions', page, statusTab, dateFrom, dateTo],
    queryFn: () =>
      prescriptionsApi.getAll({
        page,
        limit: 10,
        status:
          statusTab === 'ALL' ? undefined : (statusTab as PrescriptionStatus),
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    refetchInterval: autoRefresh ? 15000 : false,
  });

  const medicinesQuery = useQuery({
    queryKey: ['rx-edit-medicines'],
    queryFn: () => medicinesApi.getAll({ limit: 100, isActive: 'true' }),
    enabled: Boolean(editTarget),
  });

  const invalidateRxAndStock = () => {
    queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    queryClient.invalidateQueries({ queryKey: ['medicines'] });
    queryClient.invalidateQueries({ queryKey: ['sidebar-badge-rx'] });
    queryClient.invalidateQueries({ queryKey: ['sidebar-badge-lowstock'] });
  };

  const processMutation = useMutation({
    mutationFn: prescriptionsApi.process,
    onSuccess: (updated) => {
      toast.success('Resep dipindahkan ke status Sedang Diproses.');
      invalidateRxAndStock();
      openDispenseDrawer(updated);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const revertMutation = useMutation({
    mutationFn: prescriptionsApi.revert,
    onSuccess: () => {
      toast.success('Resep dikembalikan ke status Menunggu.');
      invalidateRxAndStock();
      setDispenseTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const dispenseMutation = useMutation({
    mutationFn: ({
      id,
      items,
    }: {
      id: string;
      items: Array<{ prescriptionItemId: string; quantityDispensed: number }>;
    }) => prescriptionsApi.dispense(id, items),
    onSuccess: () => {
      toast.success('Penyerahan obat selesai dicatat & stok telah dikurangi.');
      invalidateRxAndStock();
      setDispenseTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const fullDispenseMutation = useMutation({
    mutationFn: async (rx: Prescription) => {
      if (rx.status === 'MENUNGGU') {
        await prescriptionsApi.process(rx.id);
      }
      return prescriptionsApi.dispense(
        rx.id,
        rx.items.map((it) => ({
          prescriptionItemId: it.id,
          quantityDispensed: it.quantity,
        }))
      );
    },
    onSuccess: () => {
      toast.success('Seluruh obat berhasil diserahkan penuh & stok otomatis terpotong!');
      invalidateRxAndStock();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const printEtiket = (rx: Prescription) => {
    const win = window.open('', '_blank', 'width=720,height=640');
    if (!win) {
      toast.error('Pop-up diblokir browser. Izinkan pop-up untuk mencetak etiket.');
      return;
    }
    const patient = rx.medicalRecord.appointment.patient;
    const doctor = rx.medicalRecord.appointment.doctor;
    const labelsHtml = rx.items
      .map(
        (it) => `
        <div style="border:1.5px solid #0f172a;border-radius:8px;padding:12px;margin-bottom:12px;page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;border-bottom:1px dashed #94a3b8;padding-bottom:6px;margin-bottom:8px;font-size:11px;">
            <strong>KLINIK PRATAMA SEHAT SENTOSA</strong>
            <span>${new Date().toLocaleDateString('id-ID')}</span>
          </div>
          <div style="font-size:12px;margin-bottom:6px;">
            Pasien: <strong>${patient.user.name}</strong> (${patient.medicalRecordNo})
          </div>
          <div style="font-size:14px;font-weight:700;margin-bottom:4px;">
            ${it.medicine.name} — ${it.quantity} ${it.medicine.unit}
          </div>
          <div style="font-size:13px;background:#f1f5f9;padding:6px 8px;border-radius:6px;font-weight:600;">
            Aturan Pakai: ${it.dosage}
          </div>
          ${it.notes ? `<div style="font-size:11px;margin-top:4px;color:#334155;">Catatan: ${it.notes}</div>` : ''}
          <div style="font-size:10px;color:#64748b;margin-top:6px;">Dokter: ${doctor.user.name}</div>
        </div>`
      )
      .join('');

    win.document.write(`
      <!doctype html>
      <html>
        <head><title>Etiket Obat - ${patient.user.name}</title></head>
        <body style="font-family:sans-serif;padding:16px;color:#0f172a;">
          ${labelsHtml}
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof prescriptionsApi.update>[1];
    }) => prescriptionsApi.update(id, payload),
    onSuccess: () => {
      toast.success('Resep berhasil diperbarui.');
      invalidateRxAndStock();
      setEditTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: prescriptionsApi.cancel,
    onSuccess: () => {
      toast.success('Resep berhasil dibatalkan.');
      invalidateRxAndStock();
      setCancelTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const syncSatusehatRxMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: 'REQUEST' | 'DISPENSE' }) =>
      integrationsApi.syncPrescription(id, stage),
    onSuccess: (res, vars) => {
      if (res.ok) {
        toast.success(`Resep (${vars.stage}) tersinkron ke SATUSEHAT.`);
      } else {
        toast.error(res.error || 'Gagal sinkronisasi resep ke SATUSEHAT.');
      }
      invalidateRxAndStock();
      queryClient.invalidateQueries({ queryKey: ['integrations-summary'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openDispenseDrawer = (rx: Prescription) => {
    setDispenseTarget(rx);
    const initial: Record<string, number> = {};
    for (const item of rx.items) {
      initial[item.id] = Math.min(item.quantity, item.medicine.stock);
    }
    setDispenseQtyMap(initial);
  };

  const openEditModal = (rx: Prescription) => {
    setEditTarget(rx);
    setEditNotes(rx.notes ?? '');
    setEditItems(
      rx.items.map((it) => ({
        medicineId: it.medicine.id,
        quantity: it.quantity,
        dosage: it.dosage,
        notes: it.notes ?? '',
      }))
    );
  };

  const dispensePreview = useMemo(() => {
    if (!dispenseTarget) {
      return { totalCost: 0, nextStatus: 'SELESAI' as PrescriptionStatus };
    }
    const totalRequested = dispenseTarget.items.reduce(
      (sum, it) => sum + it.quantity,
      0
    );
    const totalDispensed = dispenseTarget.items.reduce(
      (sum, it) => sum + (dispenseQtyMap[it.id] ?? 0),
      0
    );
    const totalCost = dispenseTarget.items.reduce(
      (sum, it) =>
        sum + (dispenseQtyMap[it.id] ?? 0) * Number(it.medicine.price),
      0
    );

    let nextStatus: PrescriptionStatus = 'SELESAI';
    if (totalDispensed === 0) nextStatus = 'TIDAK_DIAMBIL';
    else if (totalDispensed < totalRequested) nextStatus = 'DIAMBIL_SEBAGIAN';

    return { totalCost, nextStatus };
  }, [dispenseTarget, dispenseQtyMap]);

  const handleConfirmDispense = () => {
    if (!dispenseTarget) return;
    const payload = dispenseTarget.items.map((it) => ({
      prescriptionItemId: it.id,
      quantityDispensed: dispenseQtyMap[it.id] ?? 0,
    }));
    dispenseMutation.mutate({ id: dispenseTarget.id, items: payload });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (editItems.length === 0) {
      toast.error('Minimal harus ada 1 obat dalam resep.');
      return;
    }
    updateMutation.mutate({
      id: editTarget.id,
      payload: {
        notes: editNotes.trim() || undefined,
        items: editItems.map((it) => ({
          medicineId: it.medicineId,
          quantity: Number(it.quantity),
          dosage: it.dosage,
          notes: it.notes.trim() || undefined,
        })),
      },
    });
  };

  const prescriptions = rxQuery.data?.data ?? [];
  const pagination = rxQuery.data?.pagination;
  const allMedicines = medicinesQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Antrean Resep &amp; Penyerahan Obat"
        description="Proses resep dari dokter, lakukan penyerahan obat per item, dan pantau mutasi stok otomatis."
        actions={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
              <Switch
                checked={autoRefresh}
                onCheckedChange={setAutoRefresh}
                id="auto-refresh-rx"
              />
              <Label
                htmlFor="auto-refresh-rx"
                className="cursor-pointer font-medium text-slate-600"
              >
                Auto-refresh
              </Label>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => rxQuery.refetch()}
              title="Muat ulang"
            >
              <RefreshCw
                className={`h-4 w-4 ${rxQuery.isFetching ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        }
      />

      {!canDispense && !isDoctor && (
        <ReadOnlyBanner message="Pemrosesan dan penyerahan resep obat dilakukan oleh Apoteker." />
      )}

      {/* Tabs + Date Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={statusTab}
          onValueChange={(v) => {
            setStatusTab(v);
            setPage(1);
          }}
        >
          <TabsList>
            {STATUS_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="w-40"
          />
          <span className="text-xs text-slate-400">s/d</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="w-40"
          />
          {(dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Prescriptions List */}
      {rxQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : rxQuery.isError ? (
        <ErrorState
          title="Gagal memuat antrean resep"
          message={getApiErrorMessage(rxQuery.error)}
          onRetry={() => rxQuery.refetch()}
        />
      ) : prescriptions.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada antrean resep"
          description="Tidak ada resep yang sesuai dengan filter status atau tanggal saat ini."
        />
      ) : (
        <div className="space-y-4">
          {prescriptions.map((rx) => {
            const patient = rx.medicalRecord.appointment.patient;
            const doctor = rx.medicalRecord.appointment.doctor;
            const totalFee = rx.items.reduce(
              (sum, it) =>
                sum +
                (rx.status === 'MENUNGGU' || rx.status === 'DIPROSES'
                  ? it.quantity
                  : it.quantityDispensed) *
                  Number(it.medicine.price),
              0
            );

            return (
              <Card key={rx.id}>
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {patient.user.name}
                        </h3>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                          {patient.medicalRecordNo}
                        </span>
                        <PrescriptionStatusBadge status={rx.status} />
                        {rx.satusehatMedicationRequestIds &&
                          rx.satusehatMedicationRequestIds.length > 0 && (
                            <Badge variant="default" className="text-[10px]">
                              MedicationRequest OK
                            </Badge>
                          )}
                        {rx.satusehatMedicationDispenseIds &&
                          rx.satusehatMedicationDispenseIds.length > 0 && (
                            <Badge variant="success" className="text-[10px]">
                              MedicationDispense OK
                            </Badge>
                          )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Diagnosis:{' '}
                        <strong className="text-slate-700">
                          {rx.medicalRecord.diagnosis}
                        </strong>{' '}
                        • {doctor.user.name} • {formatDateTime(rx.createdAt)}
                      </p>
                      {rx.notes && (
                        <p className="mt-1 text-xs text-cyan-800 bg-cyan-50 inline-block px-2.5 py-1 rounded-md">
                          Catatan: {rx.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => printEtiket(rx)}
                        title="Cetak Etiket Obat"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Etiket
                      </Button>

                      {(canDispense || isDoctor) &&
                        ((['MENUNGGU', 'DIPROSES'].includes(rx.status) &&
                          !rx.satusehatMedicationRequestIds?.length) ||
                          (['SELESAI', 'DIAMBIL_SEBAGIAN'].includes(rx.status) &&
                            !rx.satusehatMedicationDispenseIds?.length)) && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={syncSatusehatRxMutation.isPending}
                            onClick={() =>
                              syncSatusehatRxMutation.mutate({
                                id: rx.id,
                                stage: ['SELESAI', 'DIAMBIL_SEBAGIAN'].includes(rx.status)
                                  ? 'DISPENSE'
                                  : 'REQUEST',
                              })
                            }
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Sync SATUSEHAT
                          </Button>
                        )}

                      {canDispense && rx.status === 'MENUNGGU' && (
                        <>
                          {rx.items.every((it) => it.medicine.stock >= it.quantity) && (
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() => fullDispenseMutation.mutate(rx)}
                              disabled={fullDispenseMutation.isPending}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Serahkan Penuh (1-Klik)
                            </Button>
                          )}
                          <Button
                            size="sm"
                            onClick={() => processMutation.mutate(rx.id)}
                            disabled={processMutation.isPending}
                          >
                            <Play className="h-3.5 w-3.5" />
                            Proses Resep
                          </Button>
                        </>
                      )}

                      {canDispense && rx.status === 'DIPROSES' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => revertMutation.mutate(rx.id)}
                            disabled={revertMutation.isPending}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Kembalikan
                          </Button>
                          {rx.items.every((it) => it.medicine.stock >= it.quantity) && (
                            <Button
                              size="sm"
                              onClick={() => fullDispenseMutation.mutate(rx)}
                              disabled={fullDispenseMutation.isPending}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Serahkan Penuh
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => openDispenseDrawer(rx)}
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Atur Qty
                          </Button>
                        </>
                      )}

                      {isDoctor &&
                        rx.status === 'MENUNGGU' &&
                        rx.medicalRecord.appointment.doctor.id ===
                          myDoctorQuery.data?.id && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(rx)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => setCancelTarget(rx)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Batalkan
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Prescribed Items */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {rx.items.map((it) => (
                      <div
                        key={it.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {it.medicine.name}
                          </p>
                          <p className="text-xs text-slate-500">{it.dosage}</p>
                          {it.medicine.kfaCode && (
                            <p className="text-[10px] font-mono text-cyan-700 mt-0.5">
                              KFA: {it.medicine.kfaCode}
                            </p>
                          )}
                          {rx.status === 'MENUNGGU' || rx.status === 'DIPROSES' ? (
                            <p className="text-[11px] text-slate-400 mt-1">
                              Stok: {it.medicine.stock} {it.medicine.unit}
                            </p>
                          ) : (
                            <p className="text-[11px] font-semibold text-emerald-700 mt-1">
                              Diserahkan: {it.quantityDispensed} / {it.quantity}{' '}
                              {it.medicine.unit}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="shrink-0 tabular-nums">
                          {it.quantity} {it.medicine.unit}
                        </Badge>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end text-xs text-slate-500">
                    Nilai Obat:{' '}
                    <strong className="ml-1 text-slate-900 tabular-nums">
                      {formatRupiah(totalFee)}
                    </strong>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          <Card className="overflow-hidden">
            <DataTablePagination pagination={pagination} onPageChange={setPage} />
          </Card>
        </div>
      )}

      {/* Interactive Dispensing Drawer */}
      <Sheet
        open={Boolean(dispenseTarget)}
        onOpenChange={(open) => !open && setDispenseTarget(null)}
      >
        <SheetContent className="max-w-xl">
          <SheetHeader>
            <SheetTitle>Penyerahan Obat (Dispensing)</SheetTitle>
            <SheetDescription>
              {dispenseTarget?.medicalRecord.appointment.patient.user.name} (
              {
                dispenseTarget?.medicalRecord.appointment.patient
                  .medicalRecordNo
              }
              ) • {dispenseTarget?.medicalRecord.diagnosis}
            </SheetDescription>
          </SheetHeader>

          <SheetBody className="space-y-4">
            {dispenseTarget && (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const next: Record<string, number> = {};
                      for (const it of dispenseTarget.items) {
                        next[it.id] = Math.min(it.quantity, it.medicine.stock);
                      }
                      setDispenseQtyMap(next);
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Serahkan Semua Sesuai Resep
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const next: Record<string, number> = {};
                      for (const it of dispenseTarget.items) {
                        next[it.id] = 0;
                      }
                      setDispenseQtyMap(next);
                    }}
                  >
                    Tandai Tidak Diambil (0)
                  </Button>
                </div>

                <div className="space-y-3">
                  {dispenseTarget.items.map((item) => {
                    const currentQty = dispenseQtyMap[item.id] ?? 0;
                    const maxAllowed = Math.min(
                      item.quantity,
                      item.medicine.stock
                    );
                    const stockLessThanRx = item.medicine.stock < item.quantity;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">
                              {item.medicine.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              Aturan: {item.dosage} • Harga:{' '}
                              {formatRupiah(item.medicine.price)}/
                              {item.medicine.unit}
                            </p>
                          </div>
                          <Badge variant={stockLessThanRx ? 'warning' : 'outline'}>
                            Stok: {item.medicine.stock} {item.medicine.unit}
                          </Badge>
                        </div>

                        {stockLessThanRx && (
                          <p className="text-xs text-amber-700 font-medium">
                            Stok tersedia kurang dari jumlah resep ({item.quantity}
                            ). Maksimal yang dapat diserahkan:{' '}
                            {item.medicine.stock}.
                          </p>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <span className="text-xs text-slate-500">
                            Diminta: <strong>{item.quantity}</strong>{' '}
                            {item.medicine.unit}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              disabled={currentQty <= 0}
                              onClick={() =>
                                setDispenseQtyMap((prev) => ({
                                  ...prev,
                                  [item.id]: Math.max(0, currentQty - 1),
                                }))
                              }
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </Button>
                            <Input
                              type="number"
                              min={0}
                              max={maxAllowed}
                              value={currentQty}
                              onChange={(e) => {
                                const val = Math.min(
                                  maxAllowed,
                                  Math.max(0, Number(e.target.value || 0))
                                );
                                setDispenseQtyMap((prev) => ({
                                  ...prev,
                                  [item.id]: val,
                                }));
                              }}
                              className="w-16 h-8 text-center font-bold tabular-nums"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              disabled={currentQty >= maxAllowed}
                              onClick={() =>
                                setDispenseQtyMap((prev) => ({
                                  ...prev,
                                  [item.id]: Math.min(maxAllowed, currentQty + 1),
                                }))
                              }
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </SheetBody>

          <SheetFooter className="flex-col items-stretch gap-3">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Status Akhir:</span>
                <PrescriptionStatusBadge status={dispensePreview.nextStatus} />
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 block">
                  Total Biaya Obat
                </span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {formatRupiah(dispensePreview.totalCost)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDispenseTarget(null)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                variant="success"
                disabled={dispenseMutation.isPending}
                onClick={handleConfirmDispense}
              >
                {dispenseMutation.isPending
                  ? 'Memproses...'
                  : 'Konfirmasi Penyerahan Obat'}
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Modal Edit Resep (DOKTER, status MENUNGGU) */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Resep Obat</DialogTitle>
            <DialogDescription>
              Hanya resep berstatus Menunggu yang dapat diubah oleh dokter pembuat.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-3">
              {editItems.map((it, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end rounded-xl border border-slate-200 p-3"
                >
                  <div className="sm:col-span-5 space-y-1">
                    <Label>Obat</Label>
                    <Select
                      value={it.medicineId}
                      onValueChange={(val) =>
                        setEditItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, medicineId: val } : row
                          )
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {allMedicines.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.name} (Stok {m.stock})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <Label>Jumlah</Label>
                    <Input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setEditItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, quantity: Number(e.target.value) }
                              : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-4 space-y-1">
                    <Label>Dosis</Label>
                    <Input
                      value={it.dosage}
                      onChange={(e) =>
                        setEditItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, dosage: e.target.value } : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={editItems.length <= 1}
                      className="text-rose-600"
                      onClick={() =>
                        setEditItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setEditItems((prev) => [
                  ...prev,
                  {
                    medicineId: allMedicines[0]?.id ?? '',
                    quantity: 10,
                    dosage: '3x1 sesudah makan',
                    notes: '',
                  },
                ])
              }
            >
              <Plus className="h-4 w-4" />
              Tambah Obat
            </Button>
            <div className="space-y-1">
              <Label>Catatan Resep</Label>
              <Textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Resep'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Batalkan Resep Obat?"
        description="Resep yang masih berstatus Menunggu ini akan dihapus permanen."
        confirmLabel="Ya, Batalkan Resep"
        loading={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
      />
    </div>
  );
}
