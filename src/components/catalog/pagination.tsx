import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

/** SEO-safe pagination: real links with `rel` hints, no crawlable filter universes. */
export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;

  const pages = new Set<number>([1, totalPages, page, page - 1, page + 1]);
  const ordered = [...pages].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);

  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link
          href={buildHref(page - 1)}
          rel="prev"
          className="inline-flex h-10 items-center gap-1 rounded-[3px] px-3 text-[0.8125rem] font-medium text-ink transition-colors hover:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </Link>
      ) : null}

      {ordered.map((value, index) => {
        const previous = ordered[index - 1];
        const gap = previous !== undefined && value - previous > 1;
        return (
          <span key={value} className="flex items-center gap-1.5">
            {gap ? <span className="px-1 text-ink-soft">…</span> : null}
            <Link
              href={buildHref(value)}
              aria-current={value === page ? 'page' : undefined}
              className={cn(
                'inline-flex h-10 min-w-10 items-center justify-center rounded-[3px] px-2 text-[0.8125rem] tabular-nums transition-colors',
                value === page
                  ? 'bg-primary text-white'
                  : 'text-ink hover:bg-muted',
              )}
            >
              {value}
            </Link>
          </span>
        );
      })}

      {page < totalPages ? (
        <Link
          href={buildHref(page + 1)}
          rel="next"
          className="inline-flex h-10 items-center gap-1 rounded-[3px] px-3 text-[0.8125rem] font-medium text-ink transition-colors hover:bg-muted"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
