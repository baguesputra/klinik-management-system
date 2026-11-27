import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { appointmentsApi } from '@/api/appointments.api';
import { billingsApi } from '@/api/billings.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  formatDateTime,
  formatRupiah,
  NON_CASH_REQUIRES_REF,
  PAYMENT_METHOD_GROUPS,
  PAYMENT_METHOD_LABELS,
} from '@/lib/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthStore } from '@/stores/auth.store';
import type {
  Billing,
  PaymentMethod,
  PaymentStatus,
  VoidRequestItem,
  VoidStatus,
} from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ReadOnlyBanner } from '@/components/shared/ReadOnlyBanner';
import {
  PaymentStatusBadge,
  VoidStatusBadge,
} from '@/components/shared/StatusBadge';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

const QUICK_CASH_AMOUNTS = [50000, 100000, 200000, 500000];

export function BillingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'KASIR';

  const canCreateOrPay = ['SUPER_ADMIN', 'KASIR'].includes(role);
  const canReviewVoid = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(role);
  const isKasir = role === 'KASIR';

  const tabParam = searchParams.get('tab');
  const defaultTab: 'billings' | 'voids' =
    tabParam === 'voids'
      ? 'voids'
      : tabParam === 'billings'
        ? 'billings'
        : role === 'ADMIN_KLINIK'
          ? 'voids'
          : 'billings';
  const [activeTab, setActiveTab] = useState<'billings' | 'voids'>(defaultTab);

  // Billings List State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(searchParams.get('invoice') ?? '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const debouncedSearch = useDebounce(search);

  // Create Billing Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [createAppointmentId, setCreateAppointmentId] = useState('');
  const [createConsultFee, setCreateConsultFee] = useState('150000');
  const [applyRxFee, setApplyRxFee] = useState(true);
  const [createIsBpjs, setCreateIsBpjs] = useState(false);
  const [createBpjsNo, setCreateBpjsNo] = useState('');
  const [createBpjsCovered, setCreateBpjsCovered] = useState('0');
  const [createInsProvider, setCreateInsProvider] = useState('');
  const [createInsClaimNo, setCreateInsClaimNo] = useState('');
  const [createInsCovered, setCreateInsCovered] = useState('0');
  const [createNotes, setCreateNotes] = useState('');

  // Detail & POS Drawer State
  const [selectedBillingId, setSelectedBillingId] = useState<string | null>(
    null
  );
  const [editingMedFee, setEditingMedFee] = useState(false);
  const [medFeeInput, setMedFeeInput] = useState('0');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('TUNAI');
  const [payAmountPaid, setPayAmountPaid] = useState('');
  const [payRefNo, setPayRefNo] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  // Request Void Modal
  const [voidModal, setVoidModal] = useState<{
    billingId: string;
    paymentId: string;
    amount: number;
  } | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Void List & Review State
  const [voidPage, setVoidPage] = useState(1);
  const [voidStatusFilter, setVoidStatusFilter] = useState<string>('ALL');
  const [reviewModal, setReviewModal] = useState<{
    item: VoidRequestItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const billingsQuery = useQuery({
    queryKey: [
      'billings',
      page,
      debouncedSearch,
      statusFilter,
      dateFrom,
      dateTo,
    ],
    queryFn: () =>
      billingsApi.getAll({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        paymentStatus:
          statusFilter === 'ALL' ? undefined : (statusFilter as PaymentStatus),
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['billing-detail', selectedBillingId],
    queryFn: () => billingsApi.getById(selectedBillingId!),
    enabled: Boolean(selectedBillingId),
  });

  const detailAppointmentQuery = useQuery({
    queryKey: ['billing-apt-detail', detailQuery.data?.appointment.id],
    queryFn: () => appointmentsApi.getById(detailQuery.data!.appointment.id),
    enabled: Boolean(detailQuery.data?.appointment.id),
  });

  const completedAptsQuery = useQuery({
    queryKey: ['appointments-for-billing'],
    queryFn: () => appointmentsApi.getAll({ status: 'SELESAI', limit: 50 }),
    enabled: canCreateOrPay,
    refetchInterval: 20_000,
  });

  const voidPendingBadgeQuery = useQuery({
    queryKey: ['void-requests-pending-count'],
    queryFn: () => billingsApi.getVoidRequests({ status: 'PENDING', limit: 1 }),
    enabled: canReviewVoid,
  });

  const voidRequestsQuery = useQuery({
    queryKey: ['void-requests', voidPage, voidStatusFilter],
    queryFn: () =>
      billingsApi.getVoidRequests({
        page: voidPage,
        limit: 10,
        status:
          voidStatusFilter === 'ALL'
            ? undefined
            : (voidStatusFilter as VoidStatus),
      }),
    enabled: activeTab === 'voids',
  });

  const unbilledAppointments = useMemo(() => {
    return (completedAptsQuery.data?.data ?? []).filter((apt) => !apt.billing);
  }, [completedAptsQuery.data]);

  const selectedCreateApt = useMemo(
    () => unbilledAppointments.find((a) => a.id === createAppointmentId),
    [unbilledAppointments, createAppointmentId]
  );

  const selectedAptRxFee = useMemo(() => {
    const items = selectedCreateApt?.medicalRecord?.prescription?.items;
    if (!items) return 0;
    return items.reduce(
      (sum, it) => sum + it.quantityDispensed * Number(it.medicine.price),
      0
    );
  }, [selectedCreateApt]);

  const detailAptRxFee = useMemo(() => {
    const items =
      detailAppointmentQuery.data?.medicalRecord?.prescription?.items;
    if (!items) return 0;
    return items.reduce(
      (sum, it) => sum + it.quantityDispensed * Number(it.medicine.price),
      0
    );
  }, [detailAppointmentQuery.data]);

  // Handle ?createFor=<appointmentId>, ?invoice=, and ?tab= URL params
  useEffect(() => {
    const invoiceParam = searchParams.get('invoice');
    if (invoiceParam !== null) {
      setSearch(invoiceParam);
      setPage(1);
    }

    const tabParam = searchParams.get('tab');
    if (tabParam === 'voids' || tabParam === 'billings') {
      setActiveTab(tabParam);
    }

    const createFor = searchParams.get('createFor');
    if (createFor && canCreateOrPay) {
      setCreateOpen(true);
      setCreateAppointmentId(createFor);
      searchParams.delete('createFor');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, canCreateOrPay]);

  // Sync consultFee, rxFee & BPJS info when appointment chosen in create modal
  useEffect(() => {
    if (selectedCreateApt) {
      const consultFeeNum = Number(selectedCreateApt.doctor.consultFee ?? 150000);
      setCreateConsultFee(String(consultFeeNum));
      setApplyRxFee(true);

      if (selectedCreateApt.isBpjs) {
        setCreateIsBpjs(true);
        setCreateBpjsNo(
          selectedCreateApt.bpjsNo || selectedCreateApt.patient.bpjsNo || ''
        );
        setCreateBpjsCovered(String(consultFeeNum + selectedAptRxFee));
      } else {
        setCreateIsBpjs(false);
        setCreateBpjsNo('');
        setCreateBpjsCovered('0');
      }
    }
  }, [selectedCreateApt, selectedAptRxFee]);

  // Reset POS inputs when billing detail loads/updates
  useEffect(() => {
    const b = detailQuery.data;
    if (!b) return;
    const rem = Math.max(0, Number(b.totalAmount) - Number(b.paidAmount));
    setPayAmount(String(rem));
    setPayAmountPaid(String(rem));
    setMedFeeInput(String(Number(b.medicineFee)));
    setEditingMedFee(false);
    setPayRefNo('');
    setPayNotes('');
  }, [detailQuery.data]);

  const invalidateBillingQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['billings'] });
    queryClient.invalidateQueries({ queryKey: ['billing-detail'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
    queryClient.invalidateQueries({ queryKey: ['appointments-for-billing'] });
    queryClient.invalidateQueries({ queryKey: ['void-requests'] });
    queryClient.invalidateQueries({ queryKey: ['void-requests-pending-count'] });
    queryClient.invalidateQueries({ queryKey: ['sidebar-badge-voids'] });
  };

  const createBillingMutation = useMutation({
    mutationFn: async () => {
      const created = await billingsApi.create({
        appointmentId: createAppointmentId,
        consultFee: Number(createConsultFee || 0),
        notes: createNotes.trim() || undefined,
        isBpjs: createIsBpjs,
        bpjsNo: createIsBpjs ? createBpjsNo.trim() : undefined,
        bpjsCoveredAmount: createIsBpjs
          ? Number(createBpjsCovered || 0)
          : undefined,
        insuranceProvider: createInsProvider.trim() || undefined,
        insuranceClaimNo: createInsProvider.trim()
          ? createInsClaimNo.trim()
          : undefined,
        insuranceCovered: createInsProvider.trim()
          ? Number(createInsCovered || 0)
          : undefined,
      });

      if (applyRxFee && selectedAptRxFee > 0) {
        return billingsApi.updateMedicineFee(created.id, selectedAptRxFee);
      }
      return created;
    },
    onSuccess: (created) => {
      toast.success(`Invoice ${created.invoiceNumber} berhasil dibuat.`);
      invalidateBillingQueries();
      setCreateOpen(false);
      setSelectedBillingId(created.id);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const quickCheckoutMutation = useMutation({
    mutationFn: async (apt: (typeof unbilledAppointments)[number]) => {
      const consultFeeNum = Number(apt.doctor.consultFee ?? 150000);
      const rxItems = apt.medicalRecord?.prescription?.items ?? [];
      const medFeeNum = rxItems.reduce(
        (sum, it) => sum + it.quantityDispensed * Number(it.medicine.price),
        0
      );
      const isAptBpjs = Boolean(apt.isBpjs);
      const aptBpjsNo = apt.bpjsNo || apt.patient.bpjsNo || undefined;
      const bpjsCovered = isAptBpjs ? consultFeeNum + medFeeNum : undefined;

      const created = await billingsApi.create({
        appointmentId: apt.id,
        consultFee: consultFeeNum,
        isBpjs: isAptBpjs,
        bpjsNo: isAptBpjs ? aptBpjsNo : undefined,
        bpjsCoveredAmount: bpjsCovered,
      });

      if (medFeeNum > 0) {
        return billingsApi.updateMedicineFee(created.id, medFeeNum);
      }
      return created;
    },
    onSuccess: (created) => {
      toast.success(`Invoice ${created.invoiceNumber} siap dibayar!`);
      invalidateBillingQueries();
      setSelectedBillingId(created.id);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMedFeeMutation = useMutation({
    mutationFn: ({ id, fee }: { id: string; fee: number }) =>
      billingsApi.updateMedicineFee(id, fee),
    onSuccess: () => {
      toast.success('Biaya obat tagihan diperbarui.');
      invalidateBillingQueries();
      setEditingMedFee(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const addPaymentMutation = useMutation({
    mutationFn: ({
      billingId,
      payload,
    }: {
      billingId: string;
      payload: Parameters<typeof billingsApi.addPayment>[1];
    }) => billingsApi.addPayment(billingId, payload),
    onSuccess: (res) => {
      toast.success(
        res.billingStatus === 'LUNAS'
          ? 'Pembayaran berhasil! Tagihan kini LUNAS.'
          : 'Pembayaran sebagian berhasil dicatat.'
      );
      invalidateBillingQueries();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const requestVoidMutation = useMutation({
    mutationFn: ({
      billingId,
      paymentId,
      reason,
    }: {
      billingId: string;
      paymentId: string;
      reason: string;
    }) => billingsApi.requestVoid(billingId, paymentId, reason),
    onSuccess: () => {
      toast.success('Pengajuan void pembayaran berhasil dikirim ke Admin.');
      invalidateBillingQueries();
      setVoidModal(null);
      setVoidReason('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const reviewVoidMutation = useMutation({
    mutationFn: ({
      billingId,
      paymentId,
      status,
      reviewNotes: notes,
    }: {
      billingId: string;
      paymentId: string;
      status: 'APPROVED' | 'REJECTED';
      reviewNotes: string;
    }) =>
      billingsApi.reviewVoid(billingId, paymentId, {
        status,
        reviewNotes: notes,
      }),
    onSuccess: (res) => {
      toast.success(
        res.status === 'APPROVED'
          ? 'Void disetujui & saldo tagihan telah di-rollback.'
          : 'Pengajuan void ditolak.'
      );
      invalidateBillingQueries();
      setReviewModal(null);
      setReviewNotes('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createAppointmentId) {
      toast.error('Pilih kunjungan pasien yang sudah selesai.');
      return;
    }
    if (createIsBpjs && !createBpjsNo.trim()) {
      toast.error('Nomor BPJS wajib diisi jika menggunakan penjaminan BPJS.');
      return;
    }
    if (createInsProvider.trim() && !createInsClaimNo.trim()) {
      toast.error('Nomor klaim asuransi wajib diisi.');
      return;
    }
    createBillingMutation.mutate();
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const b = detailQuery.data;
    if (!b) return;

    const remaining = Math.max(0, Number(b.totalAmount) - Number(b.paidAmount));
    const amount = Number(payAmount);
    const amountPaid = payMethod === 'TUNAI' ? Number(payAmountPaid) : amount;

    if (!amount || amount <= 0) {
      toast.error('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (amount > remaining) {
      toast.error(`Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`);
      return;
    }
    if (payMethod === 'TUNAI' && amountPaid < amount) {
      toast.error('Uang diterima tidak boleh kurang dari nominal yang dibayar.');
      return;
    }
    if (NON_CASH_REQUIRES_REF.includes(payMethod) && !payRefNo.trim()) {
      toast.error(
        `Nomor referensi wajib diisi untuk metode ${PAYMENT_METHOD_LABELS[payMethod]}.`
      );
      return;
    }

    addPaymentMutation.mutate({
      billingId: b.id,
      payload: {
        amount,
        amountPaid,
        method: payMethod,
        referenceNo: payRefNo.trim() || undefined,
        notes: payNotes.trim() || undefined,
      },
    });
  };

  const handlePdfAction = async (billing: Billing, mode: 'preview' | 'download') => {
    try {
      setPdfLoading(true);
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
      setPdfLoading(false);
    }
  };

  const billings = billingsQuery.data?.data ?? [];
  const pagination = billingsQuery.data?.pagination;
  const detail = detailQuery.data;
  const remainingBalance = detail
    ? Math.max(0, Number(detail.totalAmount) - Number(detail.paidAmount))
    : 0;
  const cashChange =
    payMethod === 'TUNAI'
      ? Math.max(0, Number(payAmountPaid || 0) - Number(payAmount || 0))
      : 0;

  const createPreviewTotal = Math.max(
    0,
    Number(createConsultFee || 0) +
      (applyRxFee ? selectedAptRxFee : 0) -
      (createIsBpjs ? Number(createBpjsCovered || 0) : 0) -
      (createInsProvider.trim() ? Number(createInsCovered || 0) : 0)
  );

  const voidRequests = voidRequestsQuery.data?.data ?? [];
  const voidPagination = voidRequestsQuery.data?.pagination;
  const pendingVoidCount = voidPendingBadgeQuery.data?.pagination?.total ?? 0;

  const handleTabChange = (nextTab: 'billings' | 'voids') => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          role === 'ADMIN_KLINIK'
            ? 'Persetujuan Void & Riwayat Tagihan'
            : 'Kasir POS & Manajemen Tagihan'
        }
        description={
          role === 'ADMIN_KLINIK'
            ? 'Tinjau pengajuan pembatalan (void) pembayaran dari kasir serta pantau riwayat transaksi klinik.'
            : 'Buat invoice pasien, terima pembayaran multi-metode/cicilan, cetak PDF, dan kelola pengajuan void.'
        }
        actions={
          canCreateOrPay && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Buat Tagihan Baru
            </Button>
          )
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => handleTabChange(v as 'billings' | 'voids')}
      >
        <TabsList>
          <TabsTrigger value="billings">
            <Receipt className="h-4 w-4" />
            Daftar Tagihan &amp; Kasir
          </TabsTrigger>
          <TabsTrigger value="voids">
            <ShieldAlert className="h-4 w-4" />
            Pengajuan Void Pembayaran
            {pendingVoidCount > 0 && (
              <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-100 px-1.5 text-[11px] font-bold text-rose-700 tabular-nums">
                {pendingVoidCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: BILLINGS */}
        <TabsContent value="billings" className="space-y-4">
          {!canCreateOrPay && (
            <ReadOnlyBanner message="Pembuatan tagihan baru dan penerimaan pembayaran dilakukan oleh Kasir. Gunakan tab Pengajuan Void Pembayaran untuk menyetujui atau menolak pembatalan transaksi." />
          )}
          {canCreateOrPay && unbilledAppointments.length > 0 && (
            <Card className="border-cyan-200 bg-gradient-to-r from-cyan-50/60 to-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-cyan-700" />
                  <p className="text-sm font-bold text-cyan-950">
                    Siap Bayar — Kunjungan Selesai Belum Ditagih ({unbilledAppointments.length})
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  Klik 1x untuk buat invoice otomatis + buka kasir POS
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {unbilledAppointments.slice(0, 6).map((apt) => {
                  const consultFeeNum = Number(apt.doctor.consultFee ?? 150000);
                  const medFeeNum = (apt.medicalRecord?.prescription?.items ?? []).reduce(
                    (s, it) => s + it.quantityDispensed * Number(it.medicine.price),
                    0
                  );
                  const estTotal = consultFeeNum + medFeeNum;
                  return (
                    <div
                      key={apt.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {apt.patient.user.name}
                          </p>
                          {apt.isBpjs && (
                            <Badge variant="success" className="text-[10px]">
                              BPJS
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {apt.patient.medicalRecordNo} • Est. {formatRupiah(estTotal)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        disabled={quickCheckoutMutation.isPending}
                        onClick={() => quickCheckoutMutation.mutate(apt)}
                      >
                        Proses Bayar
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div className="relative sm:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari No. Invoice atau nama pasien..."
                  className="pl-9"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Status</SelectItem>
                  <SelectItem value="BELUM_BAYAR">Belum Bayar</SelectItem>
                  <SelectItem value="SEBAGIAN">Dibayar Sebagian</SelectItem>
                  <SelectItem value="LUNAS">Lunas</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </Card>

          <Card className="overflow-hidden">
            {billingsQuery.isLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : billingsQuery.isError ? (
              <div className="p-6">
                <ErrorState
                  title="Gagal memuat daftar tagihan"
                  message={getApiErrorMessage(billingsQuery.error)}
                  onRetry={() => billingsQuery.refetch()}
                />
              </div>
            ) : billings.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Receipt}
                  title="Belum ada data tagihan"
                  description="Tagihan pasien yang dibuat kasir akan muncul di sini."
                />
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-slate-100">
                  {billings.map((b) => {
                    const sisa = Math.max(
                      0,
                      Number(b.totalAmount) - Number(b.paidAmount)
                    );
                    return (
                      <div
                        key={b.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedBillingId(b.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedBillingId(b.id);
                          }
                        }}
                        className="p-4 space-y-2.5 hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/40 focus-visible:ring-inset cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-xs font-bold text-slate-800">
                                {b.invoiceNumber}
                              </span>
                              {b.isBpjs && (
                                <Badge variant="default" className="text-[10px]">
                                  BPJS
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 font-semibold text-slate-900 truncate">
                              {b.appointment.patient.user.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {b.appointment.patient.medicalRecordNo} •{' '}
                              {b.appointment.doctor.user.name}
                            </p>
                          </div>
                          <PaymentStatusBadge status={b.paymentStatus} />
                        </div>
                        <div className="flex items-center justify-between text-xs tabular-nums pt-1">
                          <div>
                            <span className="text-slate-500">Total: </span>
                            <strong className="text-slate-900">
                              {formatRupiah(b.totalAmount)}
                            </strong>
                            {sisa > 0 && (
                              <span className="ml-2 text-rose-600 font-medium">
                                Sisa {formatRupiah(sisa)}
                              </span>
                            )}
                          </div>
                          <span className="text-slate-500">
                            {formatDateTime(b.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>No. Invoice</TableHead>
                        <TableHead>Pasien</TableHead>
                        <TableHead>Total Tagihan</TableHead>
                        <TableHead>Sudah Dibayar</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Tanggal</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {billings.map((b) => {
                        const sisa = Math.max(
                          0,
                          Number(b.totalAmount) - Number(b.paidAmount)
                        );
                        return (
                          <TableRow
                            key={b.id}
                            tabIndex={0}
                            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/40 focus-visible:ring-inset"
                            onClick={() => setSelectedBillingId(b.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedBillingId(b.id);
                              }
                            }}
                          >
                            <TableCell>
                              <span className="font-mono text-xs font-bold text-slate-800">
                                {b.invoiceNumber}
                              </span>
                              {b.isBpjs && (
                                <Badge variant="default" className="ml-2 text-[10px]">
                                  BPJS
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <p className="font-semibold text-slate-900">
                                {b.appointment.patient.user.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {b.appointment.patient.medicalRecordNo} •{' '}
                                {b.appointment.doctor.user.name}
                              </p>
                            </TableCell>
                            <TableCell className="font-bold text-slate-900 tabular-nums">
                              {formatRupiah(b.totalAmount)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              <p className="font-semibold text-emerald-700">
                                {formatRupiah(b.paidAmount)}
                              </p>
                              {sisa > 0 && (
                                <p className="text-[11px] text-rose-600">
                                  Sisa: {formatRupiah(sisa)}
                                </p>
                              )}
                            </TableCell>
                            <TableCell>
                              <PaymentStatusBadge status={b.paymentStatus} />
                            </TableCell>
                            <TableCell className="text-xs text-slate-500">
                              {formatDateTime(b.createdAt)}
                            </TableCell>
                            <TableCell
                              className="text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                size="sm"
                                variant={
                                  b.paymentStatus === 'LUNAS'
                                    ? 'outline'
                                    : 'default'
                                }
                                onClick={() => setSelectedBillingId(b.id)}
                              >
                                {b.paymentStatus === 'LUNAS'
                                  ? 'Detail / PDF'
                                  : 'Bayar / Detail'}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                <DataTablePagination
                  pagination={pagination}
                  onPageChange={setPage}
                />
              </>
            )}
          </Card>
        </TabsContent>

        {/* TAB 2: VOID REQUESTS */}
        <TabsContent value="voids" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Select
              value={voidStatusFilter}
              onValueChange={(v) => {
                setVoidStatusFilter(v);
                setVoidPage(1);
              }}
            >
              <SelectTrigger className="w-52 bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status Void</SelectItem>
                <SelectItem value="PENDING">Menunggu Persetujuan</SelectItem>
                <SelectItem value="APPROVED">Disetujui</SelectItem>
                <SelectItem value="REJECTED">Ditolak</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => voidRequestsQuery.refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang
            </Button>
          </div>

          <Card className="overflow-hidden">
            {voidRequestsQuery.isLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : voidRequestsQuery.isError ? (
              <div className="p-6">
                <ErrorState
                  title="Gagal memuat pengajuan void"
                  message={getApiErrorMessage(voidRequestsQuery.error)}
                  onRetry={() => voidRequestsQuery.refetch()}
                />
              </div>
            ) : voidRequests.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={ShieldAlert}
                  title="Belum ada pengajuan void"
                  description="Pengajuan pembatalan transaksi pembayaran dari kasir akan tampil di sini."
                />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice &amp; Pasien</TableHead>
                      <TableHead>Pembayaran</TableHead>
                      <TableHead>Alasan Pengajuan</TableHead>
                      <TableHead>Diajukan Oleh</TableHead>
                      <TableHead>Status</TableHead>
                      {canReviewVoid && (
                        <TableHead className="text-right">Aksi</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {voidRequests.map((vr) => (
                      <TableRow key={vr.id}>
                        <TableCell>
                          <p className="font-mono text-xs font-bold text-slate-900">
                            {vr.payment.billing.invoiceNumber}
                          </p>
                          <p className="text-xs text-slate-500">
                            {vr.payment.billing.appointment.patient.user.name}
                          </p>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          <p className="font-bold text-slate-900">
                            {formatRupiah(vr.payment.amount)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {PAYMENT_METHOD_LABELS[vr.payment.method]}
                          </p>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <p className="text-sm text-slate-800">{vr.reason}</p>
                          {vr.reviewNotes && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              Catatan review: {vr.reviewNotes}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-slate-800">
                            {vr.requester.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {formatDateTime(vr.createdAt)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <VoidStatusBadge status={vr.status} />
                        </TableCell>
                        {canReviewVoid && (
                          <TableCell className="text-right whitespace-nowrap space-x-1">
                            {vr.status === 'PENDING' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => {
                                    setReviewNotes('');
                                    setReviewModal({
                                      item: vr,
                                      decision: 'APPROVED',
                                    });
                                  }}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Setujui
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => {
                                    setReviewNotes('');
                                    setReviewModal({
                                      item: vr,
                                      decision: 'REJECTED',
                                    });
                                  }}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Tolak
                                </Button>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {vr.reviewer?.name || 'Sudah direview'}
                              </span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <DataTablePagination
                  pagination={voidPagination}
                  onPageChange={setVoidPage}
                />
              </>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* MODAL BUAT TAGIHAN BARU */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Buat Tagihan (Invoice) Baru</DialogTitle>
            <DialogDescription>
              Pilih kunjungan berstatus Selesai yang belum memiliki tagihan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Pilih Kunjungan Selesai *</Label>
              <Select
                value={createAppointmentId}
                onValueChange={setCreateAppointmentId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kunjungan pasien..." />
                </SelectTrigger>
                <SelectContent>
                  {unbilledAppointments.length === 0 ? (
                    <SelectItem value="_empty" disabled>
                      Semua kunjungan selesai sudah dibuatkan tagihan
                    </SelectItem>
                  ) : (
                    unbilledAppointments.map((apt) => (
                      <SelectItem key={apt.id} value={apt.id}>
                        {apt.patient.user.name} ({apt.patient.medicalRecordNo})
                        — {apt.doctor.user.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Biaya Konsultasi Dokter (Rp) *</Label>
                <Input
                  type="number"
                  min={0}
                  value={createConsultFee}
                  onChange={(e) => setCreateConsultFee(e.target.value)}
                  required
                />
              </div>

              {selectedAptRxFee > 0 && (
                <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-cyan-900">
                      Biaya Obat Resep
                    </p>
                    <p className="text-sm font-bold text-cyan-700 tabular-nums">
                      {formatRupiah(selectedAptRxFee)}
                    </p>
                  </div>
                  <Switch
                    checked={applyRxFee}
                    onCheckedChange={setApplyRxFee}
                  />
                </div>
              )}
            </div>

            {/* BPJS Section */}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">
                  Penjaminan BPJS Kesehatan
                </Label>
                <Switch
                  checked={createIsBpjs}
                  onCheckedChange={setCreateIsBpjs}
                />
              </div>
              {createIsBpjs && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Nomor BPJS *</Label>
                    <Input
                      value={createBpjsNo}
                      onChange={(e) => setCreateBpjsNo(e.target.value)}
                      placeholder="0001234567890"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Nominal Ditanggung BPJS (Rp)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={createBpjsCovered}
                      onChange={(e) => setCreateBpjsCovered(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Asuransi Swasta */}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
              <Label className="text-sm font-semibold">
                Asuransi Swasta (Opsional)
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  value={createInsProvider}
                  onChange={(e) => setCreateInsProvider(e.target.value)}
                  placeholder="Nama Asuransi"
                />
                <Input
                  value={createInsClaimNo}
                  onChange={(e) => setCreateInsClaimNo(e.target.value)}
                  placeholder="No. Klaim"
                />
                <Input
                  type="number"
                  min={0}
                  value={createInsCovered}
                  onChange={(e) => setCreateInsCovered(e.target.value)}
                  placeholder="Nominal Tanggungan"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Catatan Tagihan (Opsional)</Label>
              <Input
                value={createNotes}
                onChange={(e) => setCreateNotes(e.target.value)}
                placeholder="Catatan kasir..."
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
              <span className="text-xs text-slate-300">
                Estimasi Total Tagihan Pasien
              </span>
              <span className="text-lg font-bold tabular-nums">
                {formatRupiah(createPreviewTotal)}
              </span>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createBillingMutation.isPending}>
                {createBillingMutation.isPending
                  ? 'Membuat Invoice...'
                  : 'Buat Invoice'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DRAWER DETAIL INVOICE & KASIR POS */}
      <Sheet
        open={Boolean(selectedBillingId)}
        onOpenChange={(open) => !open && setSelectedBillingId(null)}
      >
        <SheetContent className="max-w-2xl">
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle className="font-mono">
                {detail?.invoiceNumber || 'Detail Tagihan'}
              </SheetTitle>
              {detail && <PaymentStatusBadge status={detail.paymentStatus} />}
            </div>
            <SheetDescription>
              {detail?.appointment.patient.user.name} (
              {detail?.appointment.patient.medicalRecordNo}) •{' '}
              {detail?.appointment.doctor.user.name}
            </SheetDescription>
          </SheetHeader>

          <SheetBody className="space-y-6">
            {detailQuery.isLoading || !detail ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <>
                {/* PDF Actions */}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pdfLoading}
                    onClick={() => handlePdfAction(detail, 'preview')}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Pratinjau Invoice PDF
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pdfLoading}
                    onClick={() => handlePdfAction(detail, 'download')}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Unduh PDF
                  </Button>
                </div>

                {/* Rincian Biaya */}
                <Card>
                  <CardContent className="p-4 space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Biaya Konsultasi</span>
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(detail.consultFee)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Biaya Obat</span>
                      {editingMedFee ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min={0}
                            value={medFeeInput}
                            onChange={(e) => setMedFeeInput(e.target.value)}
                            className="h-8 w-32 text-right tabular-nums"
                          />
                          <Button
                            size="sm"
                            onClick={() =>
                              updateMedFeeMutation.mutate({
                                id: detail.id,
                                fee: Number(medFeeInput || 0),
                              })
                            }
                            disabled={updateMedFeeMutation.isPending}
                          >
                            Simpan
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingMedFee(false)}
                          >
                            Batal
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums">
                            {formatRupiah(detail.medicineFee)}
                          </span>
                          {canCreateOrPay &&
                            detail.paymentStatus !== 'LUNAS' && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-xs text-cyan-700"
                                onClick={() => {
                                  if (detailAptRxFee > 0 && Number(detail.medicineFee) === 0) {
                                    setMedFeeInput(String(detailAptRxFee));
                                  }
                                  setEditingMedFee(true);
                                }}
                              >
                                Ubah
                              </Button>
                            )}
                        </div>
                      )}
                    </div>

                    {detailAptRxFee > 0 &&
                      Number(detail.medicineFee) !== detailAptRxFee &&
                      canCreateOrPay &&
                      detail.paymentStatus !== 'LUNAS' && (
                        <div className="flex items-center justify-between rounded-lg bg-cyan-50 px-3 py-2 text-xs text-cyan-900">
                          <span>
                            Tercatat resep ter-dispense sebesar{' '}
                            <strong className="tabular-nums">
                              {formatRupiah(detailAptRxFee)}
                            </strong>
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs bg-white"
                            onClick={() =>
                              updateMedFeeMutation.mutate({
                                id: detail.id,
                                fee: detailAptRxFee,
                              })
                            }
                          >
                            Terapkan ke Tagihan
                          </Button>
                        </div>
                      )}

                    {detail.isBpjs && detail.bpjsCoveredAmount && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Ditanggung BPJS ({detail.bpjsNo})</span>
                        <span className="font-semibold tabular-nums">
                          - {formatRupiah(detail.bpjsCoveredAmount)}
                        </span>
                      </div>
                    )}

                    {detail.insuranceProvider && detail.insuranceCovered && (
                      <div className="flex justify-between text-emerald-700">
                        <span>
                          Ditanggung {detail.insuranceProvider} (
                          {detail.insuranceClaimNo})
                        </span>
                        <span className="font-semibold tabular-nums">
                          - {formatRupiah(detail.insuranceCovered)}
                        </span>
                      </div>
                    )}

                    <div className="border-t border-slate-100 pt-2.5 flex justify-between font-bold text-slate-900">
                      <span>Total Tagihan</span>
                      <span className="tabular-nums">
                        {formatRupiah(detail.totalAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Sudah Dibayar</span>
                      <span className="tabular-nums">
                        {formatRupiah(detail.paidAmount)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-900 px-4 py-3 text-white flex justify-between items-center">
                      <span className="text-xs font-medium text-slate-300">
                        Sisa Tagihan
                      </span>
                      <span className="text-xl font-bold tabular-nums">
                        {formatRupiah(remainingBalance)}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* FORM POS PEMBAYARAN */}
                {canCreateOrPay && detail.paymentStatus !== 'LUNAS' && (
                  <form
                    onSubmit={handlePaymentSubmit}
                    className="rounded-2xl border border-cyan-200 bg-cyan-50/40 p-5 space-y-4"
                  >
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Banknote className="h-4 w-4 text-cyan-600" />
                      Input Pembayaran Kasir (POS)
                    </h4>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label>Nominal Tagihan yang Dibayar (Rp)</Label>
                        <button
                          type="button"
                          onClick={() => {
                            setPayAmount(String(remainingBalance));
                            setPayAmountPaid(String(remainingBalance));
                          }}
                          className="text-xs font-semibold text-cyan-700 hover:underline cursor-pointer"
                        >
                          Bayar Penuh ({formatRupiah(remainingBalance)})
                        </button>
                      </div>
                      <Input
                        type="number"
                        min={1}
                        max={remainingBalance}
                        value={payAmount}
                        onChange={(e) => {
                          setPayAmount(e.target.value);
                          if (payMethod !== 'TUNAI') {
                            setPayAmountPaid(e.target.value);
                          }
                        }}
                        className="font-bold text-base tabular-nums bg-white"
                        required
                      />
                    </div>

                    {/* 13 Payment Methods Grid */}
                    <div className="space-y-2.5">
                      <Label>Pilih Metode Pembayaran</Label>
                      <div className="space-y-2.5">
                        {PAYMENT_METHOD_GROUPS.map((grp) => (
                          <div key={grp.group} className="space-y-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              {grp.group}
                            </p>
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                              {grp.methods.map((m) => (
                                <button
                                  key={m.value}
                                  type="button"
                                  onClick={() => {
                                    setPayMethod(m.value);
                                    if (m.value !== 'TUNAI') {
                                      setPayAmountPaid(payAmount);
                                    }
                                  }}
                                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                                    payMethod === m.value
                                      ? 'border-cyan-600 bg-cyan-600 text-white shadow-xs'
                                      : 'border-slate-200 bg-white text-slate-700 hover:border-cyan-300'
                                  }`}
                                >
                                  {m.shortLabel}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {payMethod === 'TUNAI' ? (
                      <div className="space-y-2">
                        <Label>Uang Diterima (Rp)</Label>
                        <Input
                          type="number"
                          min={1}
                          value={payAmountPaid}
                          onChange={(e) => setPayAmountPaid(e.target.value)}
                          className="font-bold tabular-nums bg-white"
                          required
                        />
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs bg-white"
                            onClick={() => setPayAmountPaid(payAmount)}
                          >
                            Uang Pas
                          </Button>
                          {QUICK_CASH_AMOUNTS.map((amt) => (
                            <Button
                              key={amt}
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs bg-white tabular-nums"
                              onClick={() => setPayAmountPaid(String(amt))}
                            >
                              {formatRupiah(amt)}
                            </Button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm">
                          <span className="font-medium text-emerald-800">
                            Kembalian
                          </span>
                          <span className="font-bold text-emerald-700 tabular-nums">
                            {formatRupiah(cashChange)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      NON_CASH_REQUIRES_REF.includes(payMethod) && (
                        <div className="space-y-1.5">
                          <Label>Nomor Referensi / Bukti Transaksi *</Label>
                          <Input
                            value={payRefNo}
                            onChange={(e) => setPayRefNo(e.target.value)}
                            placeholder="Contoh: REF-20261122-001 / No. Approval EDC"
                            className="bg-white"
                            required
                          />
                        </div>
                      )
                    )}

                    <div className="space-y-1.5">
                      <Label>Catatan Pembayaran (Opsional)</Label>
                      <Input
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        placeholder="Catatan tambahan..."
                        className="bg-white"
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full h-10.5 font-bold"
                      disabled={addPaymentMutation.isPending}
                    >
                      {addPaymentMutation.isPending
                        ? 'Memproses Pembayaran...'
                        : 'Catat Pembayaran'}
                    </Button>
                  </form>
                )}

                {/* Riwayat Pembayaran */}
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-cyan-600" />
                    Riwayat Pembayaran ({detail.payments.length})
                  </h4>
                  {detail.payments.length === 0 ? (
                    <p className="text-sm text-slate-500 rounded-xl border border-dashed border-slate-200 p-4 text-center">
                      Belum ada transaksi pembayaran pada tagihan ini.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.payments.map((p) => {
                        const canRequestVoid =
                          isKasir &&
                          p.createdBy === user?.id &&
                          !p.isVoid &&
                          !p.voidRequest;

                        return (
                          <div
                            key={p.id}
                            className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">
                                  {PAYMENT_METHOD_LABELS[p.method]}
                                </Badge>
                                <span className="font-bold text-slate-900 tabular-nums">
                                  {formatRupiah(p.amount)}
                                </span>
                                {p.voidRequest && (
                                  <VoidStatusBadge status={p.voidRequest.status} />
                                )}
                              </div>
                              <p className="text-xs text-slate-500 mt-1">
                                Kasir: {p.kasir.name} •{' '}
                                {formatDateTime(p.createdAt)}
                                {p.referenceNo && ` • Ref: ${p.referenceNo}`}
                                {Number(p.change) > 0 &&
                                  ` • Kembali: ${formatRupiah(p.change)}`}
                              </p>
                            </div>

                            {canRequestVoid && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="text-rose-600 border-rose-200 hover:bg-rose-50"
                                onClick={() => {
                                  setVoidReason('');
                                  setVoidModal({
                                    billingId: detail.id,
                                    paymentId: p.id,
                                    amount: Number(p.amount),
                                  });
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Ajukan Void
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Modal Ajukan Void (KASIR) */}
      <Dialog
        open={Boolean(voidModal)}
        onOpenChange={(open) => !open && setVoidModal(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ajukan Pembatalan (Void) Pembayaran</DialogTitle>
            <DialogDescription>
              Nominal pembayaran:{' '}
              <strong>{formatRupiah(voidModal?.amount)}</strong>. Pengajuan akan
              ditinjau oleh Admin Klinik atau Super Admin.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!voidModal) return;
              if (voidReason.trim().length < 10) {
                toast.error('Alasan pengajuan void minimal 10 karakter.');
                return;
              }
              requestVoidMutation.mutate({
                billingId: voidModal.billingId,
                paymentId: voidModal.paymentId,
                reason: voidReason.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Alasan Pengajuan Void (min. 10 karakter) *</Label>
              <Textarea
                rows={3}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Contoh: Salah memilih metode pembayaran, seharusnya QRIS bukan Tunai..."
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setVoidModal(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={requestVoidMutation.isPending}
              >
                {requestVoidMutation.isPending
                  ? 'Mengirim...'
                  : 'Kirim Pengajuan Void'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Review Void (SUPER_ADMIN / ADMIN_KLINIK) */}
      <Dialog
        open={Boolean(reviewModal)}
        onOpenChange={(open) => !open && setReviewModal(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewModal?.decision === 'APPROVED'
                ? 'Setujui Pengajuan Void?'
                : 'Tolak Pengajuan Void?'}
            </DialogTitle>
            <DialogDescription>
              Invoice {reviewModal?.item.payment.billing.invoiceNumber} •{' '}
              {formatRupiah(reviewModal?.item.payment.amount)}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reviewModal) return;
              if (reviewNotes.trim().length < 5) {
                toast.error('Catatan review minimal 5 karakter.');
                return;
              }
              reviewVoidMutation.mutate({
                billingId: reviewModal.item.payment.billingId,
                paymentId: reviewModal.item.paymentId,
                status: reviewModal.decision,
                reviewNotes: reviewNotes.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <strong>Alasan kasir:</strong> {reviewModal?.item.reason}
            </div>
            <div className="space-y-1.5">
              <Label>Catatan Review (min. 5 karakter) *</Label>
              <Textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Tuliskan catatan persetujuan atau alasan penolakan..."
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewModal(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant={
                  reviewModal?.decision === 'APPROVED'
                    ? 'success'
                    : 'destructive'
                }
                disabled={reviewVoidMutation.isPending}
              >
                {reviewVoidMutation.isPending
                  ? 'Memproses...'
                  : reviewModal?.decision === 'APPROVED'
                    ? 'Ya, Setujui Void'
                    : 'Ya, Tolak Void'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
