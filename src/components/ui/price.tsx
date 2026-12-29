import { formatMoney } from '@/lib/utils/money';
import { cn } from '@/lib/utils/cn';

export function Price({
  value,
  compareAt,
  size = 'md',
  className,
}: {
  value?: string | null;
  compareAt?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    sm: 'text-[0.875rem]',
    md: 'text-[0.9375rem]',
    lg: 'text-lg',
    xl: 'text-2xl',
  } as const;

  const showCompare = Boolean(compareAt && value && compareAt !== value);

  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span className={cn('font-medium tabular-nums text-ink', sizes[size])}>
        {formatMoney(value)}
      </span>
      {showCompare ? (
        <span className="text-[0.8125rem] text-ink-soft line-through tabular-nums">
          {formatMoney(compareAt)}
        </span>
      ) : null}
    </div>
  );
}
