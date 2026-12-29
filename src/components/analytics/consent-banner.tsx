'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAnalytics } from './analytics-provider';

/**
 * Minimal consent prompt. No optional pixel runs before a deliberate choice, and the
 * choice can be revisited from the footer ("Cookie settings") by clearing the stored
 * preference.
 */
export function ConsentBanner() {
  const { consent, setConsent, ready } = useAnalytics();
  const [dismissed, setDismissed] = useState(false);

  // `consent` is read from the cookie store, so an explicit choice hides the banner
  // without any extra effect.
  if (!ready || dismissed || consent !== null) return null;

  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+0.5rem)] z-[95] px-3 md:bottom-4 md:left-auto md:right-4 md:max-w-sm md:px-0">
      <div className="animate-fade-up rounded-[6px] border border-line bg-surface p-4 shadow-[var(--shadow-raised)]">
        <p className="text-[0.8125rem] leading-relaxed text-ink">
          We use optional analytics cookies to understand how the store is used. Nothing is
          loaded unless you say yes.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void setConsent('granted');
              setDismissed(true);
            }}
            className="h-9 flex-1 rounded-[3px] bg-primary px-3 text-[0.8125rem] font-medium text-white transition-colors hover:bg-primary-hover"
          >
            Allow analytics
          </button>
          <button
            type="button"
            onClick={() => {
              void setConsent('denied');
              setDismissed(true);
            }}
            className="h-9 flex-1 rounded-[3px] border border-line-strong px-3 text-[0.8125rem] font-medium text-ink transition-colors hover:bg-muted"
          >
            No thanks
          </button>
        </div>
        <p className="mt-2.5 text-[0.6875rem] text-ink-soft">
          Read our{' '}
          <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-primary">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
