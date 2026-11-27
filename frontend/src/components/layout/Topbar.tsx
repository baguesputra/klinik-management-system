import {
  CalendarDays,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { RoleBadge } from '@/components/shared/StatusBadge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { resolveBreadcrumb } from '@/components/layout/navigation';
import { useAuthStore } from '@/stores/auth.store';
import { authApi } from '@/api/auth.api';

interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenCommand: () => void;
}

export function Topbar({ onOpenMobileMenu, onOpenCommand }: TopbarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const role = user?.role ?? 'PASIEN';
  const crumb = resolveBreadcrumb(location.pathname, role);

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Tetap bersihkan sesi lokal walau server gagal
    } finally {
      logout();
      toast.success('Anda berhasil keluar dari sistem.');
      navigate('/login');
    }
  };

  const initials = (user?.name ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 sm:px-6 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Contextual Page Breadcrumb */}
        <div className="hidden sm:flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-medium text-slate-500 truncate max-w-36">
            {crumb.group}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-800 truncate max-w-48">
            {crumb.label}
          </span>
          {crumb.readOnly && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 shrink-0">
              Pantau
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-600 transition-colors hover:border-slate-300 hover:bg-white cursor-pointer w-40 sm:w-56"
        >
          <Search className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
          <span className="truncate flex-1 text-left">Pencarian...</span>
          <kbd className="hidden sm:inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
            Ctrl K
          </kbd>
        </button>

        <div className="hidden xl:flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-100/70 px-3 py-1.5 rounded-lg">
          <CalendarDays className="h-3.5 w-3.5 text-cyan-600" />
          <span>{todayFormatted}</span>
        </div>

        {user && (
          <div className="hidden md:block">
            <RoleBadge role={user.role} />
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-full p-1 pr-2 transition-colors hover:bg-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            >
              <Avatar className="h-8 w-8">
                {user?.avatarUrl && (
                  <AvatarImage src={user.avatarUrl} alt={user.name} />
                )}
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden lg:inline max-w-32 truncate text-sm font-semibold text-slate-700">
                {user?.name}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="font-semibold text-slate-900 truncate">{user?.name}</p>
              <p className="text-xs font-normal text-slate-500 truncate">
                {user?.email}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {user?.role === 'PASIEN' && (
              <DropdownMenuItem onClick={() => navigate('/portal/profile')}>
                <UserIcon className="h-4 w-4 text-slate-500" />
                Profil &amp; Kartu Pasien
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => navigate('/dashboard')}>
              <UserIcon className="h-4 w-4 text-slate-500" />
              Dashboard Utama
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
