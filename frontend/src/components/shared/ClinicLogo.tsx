import { cn } from '@/lib/utils';

interface ClinicLogoProps {
  collapsed?: boolean;
  dark?: boolean;
  className?: string;
}

export function ClinicLogo({
  collapsed = false,
  dark = false,
  className,
}: ClinicLogoProps) {
  return (
    <div className={cn('flex items-center gap-3 select-none', className)}>
      <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-cyan-700 shadow-sm shadow-cyan-600/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor">
          <rect x="10" y="3" width="4" height="18" rx="1.5" />
          <rect x="3" y="10" width="18" height="4" rx="1.5" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <p
            className={cn(
              'truncate text-sm font-bold tracking-tight',
              dark ? 'text-white' : 'text-slate-900'
            )}
          >
            Klinik Management
          </p>
          <p
            className={cn(
              'truncate text-[11px] font-medium',
              dark ? 'text-cyan-200' : 'text-slate-500'
            )}
          >
            Sistem Klinik &amp; Farmasi
          </p>
        </div>
      )}
    </div>
  );
}
