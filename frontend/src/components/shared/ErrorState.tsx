import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

/**
 * Standard error recovery banner/card for failed queries so network issues
 * are never disguised as empty clinic records.
 */
export function ErrorState({
  title = 'Gagal memuat data',
  message = 'Terjadi gangguan koneksi ke server. Periksa jaringan lalu coba lagi.',
  onRetry,
  compact = false,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-rose-200/80 bg-rose-50/40 text-center',
        compact ? 'px-4 py-6' : 'px-6 py-10',
        className
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-2xl bg-rose-100 text-rose-600',
          compact ? 'h-10 w-10' : 'h-12 w-12'
        )}
      >
        <AlertCircle className={compact ? 'h-5 w-5' : 'h-6 w-6'} aria-hidden="true" />
      </div>
      <h3
        className={cn(
          'font-semibold text-slate-900',
          compact ? 'mt-3 text-sm' : 'mt-4 text-base'
        )}
      >
        {title}
      </h3>
      {message && (
        <p className="mt-1 max-w-md text-xs sm:text-sm text-slate-600">
          {message}
        </p>
      )}
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size={compact ? 'sm' : 'default'}
          onClick={onRetry}
          className="mt-4 bg-white"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}
