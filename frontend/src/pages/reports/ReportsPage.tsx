import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Banknote,
  BarChart3,
  Calendar,
  Pill,
  Receipt,
  Stethoscope,
} from 'lucide-react';
import { billingsApi } from '@/api/billings.api';
import { getApiErrorMessage } from '@/lib/axios';
import {
  formatRupiah,
  getLocalDateKey,
  getLocalMonthKey,
  PAYMENT_METHOD_LABELS,
} from '@/lib/format';
import type { PaymentMethod } from '@/types/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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

export function ReportsPage() {
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateKey());
  const [selectedMonth, setSelectedMonth] = useState(() => getLocalMonthKey());

  const dailyQuery = useQuery({
    queryKey: ['report-daily', selectedDate],
    queryFn: () => billingsApi.getDailyReport(selectedDate),
  });

  const monthlyQuery = useQuery({
    queryKey: ['report-monthly', selectedMonth],
    queryFn: () => billingsApi.getMonthlyReport(selectedMonth),
  });

  const dailyMethodChartData = useMemo(() => {
    const map = dailyQuery.data?.byPaymentMethod ?? {};
    return Object.entries(map).map(([method, amount]) => ({
      name:
        PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method,
      total: Number(amount),
    }));
  }, [dailyQuery.data]);

  const monthlyTrendData = useMemo(() => {
    const map = monthlyQuery.data?.byDay ?? {};
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, total]) => ({
        tanggal: day.slice(8, 10),
        fullDate: day,
        pemasukan: Number(total),
      }));
  }, [monthlyQuery.data]);

  const monthlyMethodData = useMemo(() => {
    const map = monthlyQuery.data?.byPaymentMethod ?? {};
    return Object.entries(map).map(([method, amount]) => ({
      name:
        PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method,
      total: Number(amount),
    }));
  }, [monthlyQuery.data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Keuangan Klinik"
        description="Analisis pemasukan harian & bulanan, kontribusi jasa dokter, obat, serta metode pembayaran."
      />

      <Tabs defaultValue="monthly">
        <TabsList>
          <TabsTrigger value="monthly">
            <BarChart3 className="h-4 w-4" />
            Laporan Bulanan
          </TabsTrigger>
          <TabsTrigger value="daily">
            <Calendar className="h-4 w-4" />
            Laporan Harian
          </TabsTrigger>
        </TabsList>

        {/* TAB BULANAN */}
        <TabsContent value="monthly" className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              Pilih bulan laporan keuangan:
            </p>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-48 bg-white"
            />
          </div>

          {monthlyQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full" />
              ))}
            </div>
          ) : monthlyQuery.isError ? (
            <ErrorState
              title="Gagal memuat laporan bulanan"
              message={getApiErrorMessage(monthlyQuery.error)}
              onRetry={() => monthlyQuery.refetch()}
            />
          ) : (
            monthlyQuery.data && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Total Pemasukan"
                    value={formatRupiah(monthlyQuery.data.totalIncome)}
                    subtitle={`Bulan ${monthlyQuery.data.month}`}
                    icon={Banknote}
                    tone="emerald"
                  />
                  <StatCard
                    title="Total Transaksi"
                    value={monthlyQuery.data.totalTransactions}
                    subtitle={`Lunas: ${monthlyQuery.data.byStatus.LUNAS} • Sebagian: ${monthlyQuery.data.byStatus.SEBAGIAN}`}
                    icon={Receipt}
                    tone="cyan"
                  />
                  <StatCard
                    title="Jasa Konsultasi"
                    value={formatRupiah(monthlyQuery.data.consultFeeTotal)}
                    icon={Stethoscope}
                    tone="indigo"
                  />
                  <StatCard
                    title="Penjualan Obat"
                    value={formatRupiah(monthlyQuery.data.medicineFeeTotal)}
                    icon={Pill}
                    tone="amber"
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <Card className="lg:col-span-7">
                    <CardHeader>
                      <CardTitle>Tren Pemasukan Harian</CardTitle>
                    </CardHeader>
                    <CardContent className="h-72">
                      {monthlyTrendData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-sm text-slate-400">
                          Belum ada transaksi pada bulan ini.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={monthlyTrendData}>
                            <defs>
                              <linearGradient
                                id="incomeGrad"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="5%"
                                  stopColor="#0891b2"
                                  stopOpacity={0.28}
                                />
                                <stop
                                  offset="95%"
                                  stopColor="#0891b2"
                                  stopOpacity={0}
                                />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e2e8f0"
                            />
                            <XAxis
                              dataKey="tanggal"
                              tick={{ fontSize: 12, fill: '#64748b' }}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#64748b' }}
                              tickFormatter={(v) =>
                                `${Math.round(Number(v) / 1000)}rb`
                              }
                            />
                            <Tooltip
                              formatter={(value) => [
                                formatRupiah(Number(value)),
                                'Pemasukan',
                              ]}
                              labelFormatter={(label) => `Tanggal ${label}`}
                            />
                            <Area
                              type="monotone"
                              dataKey="pemasukan"
                              stroke="#0891b2"
                              strokeWidth={2.5}
                              fill="url(#incomeGrad)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  <Card className="lg:col-span-5">
                    <CardHeader>
                      <CardTitle>Per Metode Pembayaran</CardTitle>
                    </CardHeader>
                    <CardContent className="h-72">
                      {monthlyMethodData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-sm text-slate-400">
                          Belum ada pembayaran tercatat.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={monthlyMethodData} layout="vertical">
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e2e8f0"
                            />
                            <XAxis type="number" hide />
                            <YAxis
                              dataKey="name"
                              type="category"
                              width={110}
                              tick={{ fontSize: 12, fill: '#334155' }}
                            />
                            <Tooltip
                              formatter={(value) => [
                                formatRupiah(Number(value)),
                                'Total',
                              ]}
                            />
                            <Bar
                              dataKey="total"
                              fill="#0891b2"
                              radius={[0, 6, 6, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Breakdown Table */}
                <Card className="overflow-hidden">
                  <CardHeader>
                    <CardTitle>Rincian Metode Pembayaran Bulan Ini</CardTitle>
                  </CardHeader>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Metode Pembayaran</TableHead>
                        <TableHead className="text-right">
                          Total Pemasukan
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {monthlyMethodData.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={2}
                            className="text-center text-slate-400 py-6"
                          >
                            Belum ada data pembayaran.
                          </TableCell>
                        </TableRow>
                      ) : (
                        monthlyMethodData.map((row) => (
                          <TableRow key={row.name}>
                            <TableCell className="font-semibold">
                              {row.name}
                            </TableCell>
                            <TableCell className="text-right font-bold tabular-nums">
                              {formatRupiah(row.total)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Card>
              </>
            )
          )}
        </TabsContent>

        {/* TAB HARIAN */}
        <TabsContent value="daily" className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">Pilih tanggal laporan:</p>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-48 bg-white"
            />
          </div>

          {dailyQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full" />
              ))}
            </div>
          ) : dailyQuery.isError ? (
            <ErrorState
              title="Gagal memuat laporan harian"
              message={getApiErrorMessage(dailyQuery.error)}
              onRetry={() => dailyQuery.refetch()}
            />
          ) : (
            dailyQuery.data && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Pemasukan Hari Ini"
                    value={formatRupiah(dailyQuery.data.totalIncome)}
                    subtitle={dailyQuery.data.date}
                    icon={Banknote}
                    tone="emerald"
                  />
                  <StatCard
                    title="Transaksi Hari Ini"
                    value={dailyQuery.data.totalTransactions}
                    subtitle={`Lunas: ${dailyQuery.data.byStatus.LUNAS} • Belum: ${dailyQuery.data.byStatus.BELUM_BAYAR}`}
                    icon={Receipt}
                    tone="cyan"
                  />
                  <StatCard
                    title="Jasa Konsultasi"
                    value={formatRupiah(dailyQuery.data.consultFeeTotal)}
                    icon={Stethoscope}
                    tone="indigo"
                  />
                  <StatCard
                    title="Biaya Obat"
                    value={formatRupiah(dailyQuery.data.medicineFeeTotal)}
                    icon={Pill}
                    tone="amber"
                  />
                </div>

                <Card className="overflow-hidden">
                  <CardHeader>
                    <CardTitle>Pemasukan per Metode Pembayaran</CardTitle>
                  </CardHeader>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Metode</TableHead>
                        <TableHead className="text-right">Jumlah</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dailyMethodChartData.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={2}
                            className="text-center text-slate-400 py-8"
                          >
                            Tidak ada transaksi pembayaran pada tanggal ini.
                          </TableCell>
                        </TableRow>
                      ) : (
                        dailyMethodChartData.map((row) => (
                          <TableRow key={row.name}>
                            <TableCell className="font-semibold">
                              {row.name}
                            </TableCell>
                            <TableCell className="text-right font-bold tabular-nums">
                              {formatRupiah(row.total)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Card>
              </>
            )
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
