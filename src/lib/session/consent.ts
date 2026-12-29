import 'server-only';
import { cookies } from 'next/headers';
import { COOKIE_NAMES, defaultCookieOptions } from './cookies';

export type ConsentValue = 'granted' | 'denied';

export interface ConsentRecord {
  analytics: ConsentValue;
  marketing: ConsentValue;
  decidedAt: string;
  version: number;
}

export const CONSENT_VERSION = 1;

export function parseConsent(raw?: string | null): ConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<ConsentRecord>;
    if (parsed.analytics !== 'granted' && parsed.analytics !== 'denied') return null;
    return {
      analytics: parsed.analytics,
      marketing: parsed.marketing === 'granted' ? 'granted' : 'denied',
      decidedAt: typeof parsed.decidedAt === 'string' ? parsed.decidedAt : new Date(0).toISOString(),
      version: typeof parsed.version === 'number' ? parsed.version : CONSENT_VERSION,
    };
  } catch {
    return null;
  }
}

export async function getConsent(): Promise<ConsentRecord | null> {
  const bag = await cookies();
  return parseConsent(bag.get(COOKIE_NAMES.consent)?.value);
}

export async function saveConsent(record: Omit<ConsentRecord, 'decidedAt' | 'version'>): Promise<ConsentRecord> {
  const value: ConsentRecord = {
    ...record,
    decidedAt: new Date().toISOString(),
    version: CONSENT_VERSION,
  };
  const bag = await cookies();
  bag.set(COOKIE_NAMES.consent, encodeURIComponent(JSON.stringify(value)), {
    ...defaultCookieOptions({ httpOnly: false, maxAge: 60 * 60 * 24 * 365 }),
  });
  return value;
}
