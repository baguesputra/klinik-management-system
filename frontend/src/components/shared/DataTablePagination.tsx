import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PaginationMeta } from '@/types/api';

interface DataTablePaginationProps {
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
}

export function DataTablePagination({
  pagination,
  onPageChange,
}: DataTablePaginationProps) {
  if (!pagination || pagination.total === 0) return null;

  const { page, limit, total, totalPages, hasNextPage, hasPrevPage } = pagination;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
      <p className="tabular-nums">
        Menampilkan <span className="font-semibold text-slate-900">{start}–{end}</span> dari{' '}
        <span className="font-semibold text-slate-900">{total}</span> data
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasPrevPage}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          Sebelumnya
        </Button>
        <span className="px-2 text-xs font-semibold text-slate-700 tabular-nums">
          Hal. {page} / {Math.max(1, totalPages)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasNextPage}
          onClick={() => onPageChange(page + 1)}
        >
          Berikutnya
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
