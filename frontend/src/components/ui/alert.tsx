import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-xl border p-4 text-sm flex items-start gap-3',
  {
    variants: {
      variant: {
        default: 'border-slate-200 bg-white text-slate-800',
        info: 'border-cyan-200 bg-cyan-50/70 text-cyan-900',
        success: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
        warning: 'border-amber-200 bg-amber-50/80 text-amber-900',
        destructive: 'border-rose-200 bg-rose-50 text-rose-900',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
));
Alert.displayName = 'Alert';

export { Alert };
