import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'sale';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-muted text-ink-soft',
    primary: 'bg-primary text-white',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-danger/10 text-danger',
    sale: 'bg-primary-soft text-primary',
  } as const;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[2px] px-2 py-[0.1875rem] text-[0.6875rem] font-semibold uppercase tracking-[0.08em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
