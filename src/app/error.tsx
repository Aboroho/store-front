'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Server-side detail is captured by BMS/Next logs; keep the client console free of PII.
    console.error('Route error', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="eyebrow mb-3">Something went wrong</p>
      <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">
        We could not load this page
      </h1>
      <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-ink-soft">
        This is usually temporary. Try again, and if it keeps happening our team can help.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/products">Continue shopping</Link>
        </Button>
      </div>
      <p className="mt-6 text-[0.75rem] text-ink-soft">
        If you were placing an order, check{' '}
        <Link href="/track-order" className="text-primary underline-offset-4 hover:underline">
          order tracking
        </Link>{' '}
        before retrying — your order may already be with us.
      </p>
    </div>
  );
}
