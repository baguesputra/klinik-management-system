import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Pill,
  Receipt,
  Search,
  UserCheck,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { getNavGroupsForRole } from '@/components/layout/navigation';
import { useAuthStore } from '@/stores/auth.store';
import { useDebounce } from '@/hooks/useDebounce';
import { patientsApi } from '@/api/patients.api';
import { medicinesApi } from '@/api/medicines.api';
import { billingsApi } from '@/api/billings.api';
import { formatRupiah } from '@/lib/format';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const role = user?.role ?? 'PASIEN';
  const navGroups = getNavGroupsForRole(role);
  const queryEnabled = open && debouncedSearch.trim().length >= 2;

  const canSearchPatients = ['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER'].includes(role);
  const canSearchMedicines = ['SUPER_ADMIN', 'APOTEKER', 'DOKTER'].includes(role);
  const canSearchBillings = ['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR'].includes(role);

  const patientsQuery = useQuery({
    queryKey: ['cmdk-patients', debouncedSearch],
    queryFn: () => patientsApi.getAll({ search: debouncedSearch, limit: 5 }),
    enabled: queryEnabled && canSearchPatients,
  });

  const medicinesQuery = useQuery({
    queryKey: ['cmdk-medicines', debouncedSearch],
    queryFn: () => medicinesApi.getAll({ search: debouncedSearch, limit: 5 }),
    enabled: queryEnabled && canSearchMedicines,
  });

  const billingsQuery = useQuery({
    queryKey: ['cmdk-billings', debouncedSearch],
    queryFn: () => billingsApi.getAll({ search: debouncedSearch, limit: 5 }),
    enabled: queryEnabled && canSearchBillings,
  });

  const goTo = (path: string) => {
    onOpenChange(false);
    setSearch('');
    navigate(path);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden gap-0">
        <DialogTitle className="sr-only">Pencarian Cepat</DialogTitle>
        <Command
          shouldFilter={true}
          className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-500"
        >
          <div className="flex items-center border-b border-slate-100 px-3.5">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Cari menu, nama pasien, No. RM, obat, atau No. Invoice..."
              className="flex h-12 w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>
          <Command.List className="max-h-96 overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-sm text-slate-500">
              Tidak ada hasil yang cocok.
            </Command.Empty>

            {navGroups.map((grp) => (
              <Command.Group key={grp.group} heading={grp.group}>
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={`${grp.group}-${item.to}`}
                      value={`${item.label} ${grp.group} ${item.to}`}
                      onSelect={() => goTo(item.to)}
                      className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-700 cursor-pointer aria-selected:bg-cyan-50 aria-selected:text-cyan-900"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-cyan-600" />
                        <span className="font-medium">{item.label}</span>
                        {item.readOnly && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                            Pantau
                          </span>
                        )}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </Command.Item>
                  );
                })}
              </Command.Group>
            ))}

            {patientsQuery.data?.data && patientsQuery.data.data.length > 0 && (
              <Command.Group heading="Pasien">
                {patientsQuery.data.data.map((p) => (
                  <Command.Item
                    key={p.id}
                    value={`pasien ${p.user.name} ${p.medicalRecordNo}`}
                    onSelect={() => goTo(`/patients/${p.id}`)}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 cursor-pointer aria-selected:bg-cyan-50 aria-selected:text-cyan-900"
                  >
                    <span className="flex items-center gap-2.5">
                      <UserCheck className="h-4 w-4 text-emerald-600" />
                      <span className="font-medium">{p.user.name}</span>
                      <span className="text-xs font-mono text-slate-400">
                        {p.medicalRecordNo}
                      </span>
                    </span>
                    <span className="text-xs text-slate-400">Detail</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {medicinesQuery.data?.data && medicinesQuery.data.data.length > 0 && (
              <Command.Group heading="Obat &amp; Farmasi">
                {medicinesQuery.data.data.map((m) => (
                  <Command.Item
                    key={m.id}
                    value={`obat ${m.name} ${m.genericName ?? ''} ${m.category}`}
                    onSelect={() => goTo('/medicines')}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 cursor-pointer aria-selected:bg-cyan-50 aria-selected:text-cyan-900"
                  >
                    <span className="flex items-center gap-2.5">
                      <Pill className="h-4 w-4 text-cyan-600" />
                      <span className="font-medium">{m.name}</span>
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      Stok: {m.stock} {m.unit}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {billingsQuery.data?.data && billingsQuery.data.data.length > 0 && (
              <Command.Group heading="Tagihan &amp; Invoice">
                {billingsQuery.data.data.map((b) => (
                  <Command.Item
                    key={b.id}
                    value={`invoice ${b.invoiceNumber} ${b.appointment.patient.user.name}`}
                    onSelect={() => goTo(`/billings?invoice=${b.invoiceNumber}`)}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 cursor-pointer aria-selected:bg-cyan-50 aria-selected:text-cyan-900"
                  >
                    <span className="flex items-center gap-2.5">
                      <Receipt className="h-4 w-4 text-amber-600" />
                      <span className="font-mono text-xs font-semibold">
                        {b.invoiceNumber}
                      </span>
                      <span>{b.appointment.patient.user.name}</span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums">
                      {formatRupiah(b.totalAmount)}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
