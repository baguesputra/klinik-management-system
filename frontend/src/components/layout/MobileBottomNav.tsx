import { NavLink } from 'react-router-dom';
import {
  Activity,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const PATIENT_BOTTOM_TABS = [
  { label: 'Beranda', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Janji', to: '/portal/appointments', icon: CalendarClock },
  { label: 'Medis', to: '/portal/medical-records', icon: Activity },
  { label: 'Tagihan', to: '/portal/billings', icon: CreditCard },
  { label: 'Profil', to: '/portal/profile', icon: ShieldCheck },
];

/**
 * Sticky mobile thumb-zone navigation rendered exclusively for PASIEN on small viewports.
 */
export function MobileBottomNav() {
  return (
    <nav
      aria-label="Navigasi Portal Pasien"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md no-print"
    >
      <div className="grid grid-cols-5 px-1 py-1">
        {PATIENT_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-xl min-h-[52px] px-1 py-1.5 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'text-cyan-700 bg-cyan-50/80 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                )
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
