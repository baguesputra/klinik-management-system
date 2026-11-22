import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ClinicLogo } from '@/components/shared/ClinicLogo';
import { getNavGroupsForRole } from '@/components/layout/navigation';
import { useAuthStore } from '@/stores/auth.store';
import { ROLE_LABELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { billingsApi } from '@/api/billings.api';
import { integrationsApi } from '@/api/integrations.api';
import { medicinesApi } from '@/api/medicines.api';
import { prescriptionsApi } from '@/api/prescriptions.api';

interface SidebarContentProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function SidebarContent({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: SidebarContentProps) {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? 'PASIEN';
  const groups = getNavGroupsForRole(role);

  const canSeeVoids = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(role);
  const canSeeLowStock = ['SUPER_ADMIN', 'APOTEKER'].includes(role);
  const canSeePendingRx = ['SUPER_ADMIN', 'APOTEKER'].includes(role);
  const canSeeFailedSync = ['SUPER_ADMIN', 'ADMIN_KLINIK'].includes(role);

  const voidQuery = useQuery({
    queryKey: ['sidebar-badge-voids'],
    queryFn: () => billingsApi.getVoidRequests({ status: 'PENDING', limit: 1 }),
    enabled: canSeeVoids,
    staleTime: 60_000,
    retry: false,
  });

  const lowStockQuery = useQuery({
    queryKey: ['sidebar-badge-lowstock'],
    queryFn: () => medicinesApi.getAll({ isLowStock: 'true', limit: 1 }),
    enabled: canSeeLowStock,
    staleTime: 60_000,
    retry: false,
  });

  const rxQuery = useQuery({
    queryKey: ['sidebar-badge-rx'],
    queryFn: () => prescriptionsApi.getAll({ status: 'MENUNGGU', limit: 1 }),
    enabled: canSeePendingRx,
    staleTime: 60_000,
    retry: false,
  });

  const failedSyncQuery = useQuery({
    queryKey: ['sidebar-badge-failed-sync'],
    queryFn: () => integrationsApi.getLogs({ status: 'FAILED', limit: 1 }),
    enabled: canSeeFailedSync,
    staleTime: 60_000,
    retry: false,
  });

  const badgeCounts = {
    voids: voidQuery.data?.pagination?.total ?? 0,
    lowStock: lowStockQuery.data?.pagination?.total ?? 0,
    prescriptions: rxQuery.data?.pagination?.total ?? 0,
    failedSync: failedSyncQuery.data?.pagination?.total ?? 0,
  };

  const initials = (user?.name ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      {/* Header */}
      <div
        className={cn(
          'flex h-16 items-center border-b border-slate-100 px-4',
          collapsed ? 'justify-center' : 'justify-between'
        )}
      >
        <ClinicLogo collapsed={collapsed} />
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            title="Ciutkan sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapse && (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="mx-auto mt-2 hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          title="Perluas sidebar"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((grp) => (
          <div key={grp.group}>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {grp.group}
              </p>
            )}
            <div className="space-y-1">
              {grp.items.map((item) => {
                const Icon = item.icon;
                const badgeCount = item.badgeKey
                  ? badgeCounts[item.badgeKey]
                  : 0;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                        collapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-cyan-50 text-cyan-800 shadow-2xs ring-1 ring-cyan-200/70 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            'h-4.5 w-4.5 shrink-0 transition-colors',
                            isActive
                              ? 'text-cyan-600'
                              : 'text-slate-400 group-hover:text-slate-700'
                          )}
                        />
                        {!collapsed && (
                          <span className="flex-1 truncate">{item.label}</span>
                        )}
                        {!collapsed && badgeCount > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-800 tabular-nums">
                            {badgeCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer User */}
      <div className="border-t border-slate-100 p-3">
        <div
          className={cn(
            'flex items-center gap-3 rounded-xl bg-slate-50/90 p-2.5',
            collapsed && 'justify-center p-2'
          )}
        >
          <Avatar className="h-9 w-9 shrink-0">
            {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name} />}
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user?.name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {ROLE_LABELS[role]}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
