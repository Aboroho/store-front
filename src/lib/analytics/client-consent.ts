'use client';

/**
 * Consent state, read from the `tasnim_consent` cookie through `useSyncExternalStore`.
 * Reading browser state this way (instead of a mount effect) avoids hydration
 * mismatches and cascading renders, and gives every consumer the same value.
 */

export type ConsentChoice = 'granted' | 'denied' | null;

export interface ConsentRecord {
  analytics: 'granted' | 'denied';
  marketing: 'granted' | 'denied';
  decidedAt: string;
  version: number;
}

export const CONSENT_COOKIE = 'tasnim_consent';
const CONSENT_MAX_AGE = 60 * 60 * 24 * 365;

let cached: ConsentChoice = null;
let hydrated = false;
const listeners = new Set<() => void>();

function parse(): ConsentChoice {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE}=`));
  if (!match) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(match.split('=').slice(1).join('='))) as {
      analytics?: string;
    };
    return parsed?.analytics === 'granted' || parsed?.analytics === 'denied'
      ? parsed.analytics
      : null;
  } catch {
    return null;
  }
}

export function consentSnapshot(): ConsentChoice {
  if (!hydrated) {
    cached = parse();
    hydrated = true;
  }
  return cached;
}

/** Server and hydration snapshot: no consent has been read yet, so nothing loads. */
export function consentServerSnapshot(): ConsentChoice {
  return null;
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  // Keep tabs in sync when the choice changes in another tab.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function writeConsentCookie(value: 'granted' | 'denied'): void {
  const record: ConsentRecord = {
    analytics: value,
    marketing: value,
    decidedAt: new Date().toISOString(),
    version: 1,
  };
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(record))}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
  cached = value;
  hydrated = true;
  for (const listener of listeners) listener();
}

/** Reset the stored choice so the banner can be shown again. */
export function clearConsentCookie(): void {
  document.cookie = `${CONSENT_COOKIE}=; path=/; max-age=0; samesite=lax`;
  cached = null;
  hydrated = true;
  for (const listener of listeners) listener();
}

export function subscribeMounted(): () => void {
  return () => {};
}

/** `false` during SSR/hydration, `true` once the client is live. */
export function mountedSnapshot(): boolean {
  return true;
}

export function mountedServerSnapshot(): boolean {
  return false;
}
