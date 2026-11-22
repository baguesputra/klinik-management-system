import { Eye } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReadOnlyBannerProps {
  title?: string;
  message: string;
  className?: string;
}

/**
 * Callout banner indicating the user is viewing an informational or monitoring view
 * where write actions are restricted to another role.
 */
export function ReadOnlyBanner({
  title = 'Mode Pantau (Baca Saja)',
  message,
  className,
}: ReadOnlyBannerProps) {
  return (
    <div
      role="status"
      className={cn(
        'rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-2.5 text-xs sm:text-sm text-slate-600 flex items-start gap-2.5',
        className
      )}
    >
      <Eye className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
      <p className="leading-relaxed">
        <span className="font-semibold text-slate-800">{title}: </span>
        {message}
      </p>
    </div>
  );
}
