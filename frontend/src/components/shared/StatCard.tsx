import type * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Tone = 'cyan' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate';

const TONE_CLASSES: Record<Tone, { bg: string; text: string; ring: string }> = {
  cyan: { bg: 'bg-cyan-50', text: 'text-cyan-600', ring: 'border-cyan-200' },
  emerald: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    ring: 'border-emerald-200',
  },
  amber: { bg: 'bg-amber-50', text: 'text-amber-600', ring: 'border-amber-200' },
  rose: { bg: 'bg-rose-50', text: 'text-rose-600', ring: 'border-rose-200' },
  indigo: {
    bg: 'bg-indigo-50',
    text: 'text-indigo-600',
    ring: 'border-indigo-200',
  },
  slate: { bg: 'bg-slate-100', text: 'text-slate-600', ring: 'border-slate-200' },
};

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: string;
  icon: LucideIcon;
  tone?: Tone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'cyan',
  active = false,
  onClick,
  className,
}: StatCardProps) {
  const colors = TONE_CLASSES[tone];

  return (
    <Card
      onClick={onClick}
      className={cn(
        'transition-all duration-150',
        onClick && 'cursor-pointer hover:shadow-md hover:-translate-y-0.5',
        active && `ring-2 ring-cyan-500 ${colors.ring}`,
        className
      )}
    >
      <CardContent className="p-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>
          )}
        </div>
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            colors.bg,
            colors.text
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}
