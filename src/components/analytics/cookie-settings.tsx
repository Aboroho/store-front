'use client';

import { useState } from 'react';
import { clearConsentCookie } from '@/lib/analytics/client-consent';

/**
 * Clears the stored consent choice so the banner is shown again. Deliberately a link,
 * not a modal: changing your mind about cookies should not require a settings centre.
 */
export function CookieSettings({ className }: { className?: string }) {
  const [cleared, setCleared] = useState(false);

  return (
    <button
      type="button"
      className={className ?? 'text-ink-soft underline-offset-2 hover:text-primary hover:underline'}
      onClick={() => {
        clearConsentCookie();
        setCleared(true);
      }}
    >
      {cleared ? 'Cookie settings reset' : 'Cookie settings'}
    </button>
  );
}
