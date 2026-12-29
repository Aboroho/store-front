import 'server-only';
import { cookies } from 'next/headers';
import { getCustomer } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import type { CustomerSession } from '@/lib/bms/types';
import { seal, unseal } from '@/lib/security/sealed-cookie';
import { COOKIE_NAMES, defaultCookieOptions } from './cookies';
import type { CustomerView } from '@/features/customer/types';

/**
 * Customer session handling.
 *
 * The BMS customer token is a capability secret. It is stored in an HttpOnly,
 * Secure, SameSite=Lax cookie, sealed with AES-256-GCM, and is never exposed to
 * client JavaScript, URLs or analytics.
 */

interface StoredSession {
  token: string;
  expiresAt?: string;
  issuedAt: number;
}

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

function ttlSeconds(expiresAt?: string): number {
  if (!expiresAt) return DEFAULT_TTL_SECONDS;
  const millis = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(millis) || millis <= 0) return 60 * 5;
  return Math.floor(millis / 1000);
}

export async function saveCustomerSession(session: CustomerSession): Promise<void> {
  const bag = await cookies();
  const stored: StoredSession = {
    token: session.customerToken,
    expiresAt: session.expiresAt ?? undefined,
    issuedAt: Date.now(),
  };
  bag.set(
    COOKIE_NAMES.customer,
    seal(stored),
    defaultCookieOptions({ maxAge: ttlSeconds(session.expiresAt ?? undefined) }),
  );
}

export async function clearCustomerSession(): Promise<void> {
  const bag = await cookies();
  bag.set(COOKIE_NAMES.customer, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
}

export async function getStoredCustomerSession(): Promise<StoredSession | null> {
  const bag = await cookies();
  const raw = bag.get(COOKIE_NAMES.customer)?.value;
  const session = unseal<StoredSession>(raw);
  if (!session?.token) return null;
  if (session.expiresAt && Date.parse(session.expiresAt) <= Date.now()) return null;
  return session;
}

export async function getCustomerToken(): Promise<string | undefined> {
  return (await getStoredCustomerSession())?.token;
}

/**
 * Loads the signed-in customer from BMS. Returns null for anonymous or expired
 * sessions; an expired session is cleared so the shopper gracefully continues as a
 * guest.
 */
export async function getCurrentCustomer(): Promise<CustomerView | null> {
  const token = await getCustomerToken();
  if (!token) return null;
  try {
    const customer = await getCustomer({ customerToken: token });
    return {
      id: customer.id,
      name: customer.name,
      email: customer.email ?? undefined,
      phone: customer.phone ?? undefined,
      altPhone: customer.altPhone ?? undefined,
      addresses: (customer.addresses ?? []).map((address) => ({
        id: address.id,
        label: address.label ?? undefined,
        addressLine: address.addressLine,
        district: address.district,
        upazila: address.upazila ?? undefined,
        postCode: address.postCode ?? undefined,
        isDefault: address.isDefault === true,
      })),
    };
  } catch (error) {
    if (isBmsError(error) && (error.status === 401 || error.status === 403)) {
      await clearCustomerSession();
      return null;
    }
    // Transient failures must not sign the customer out.
    return null;
  }
}
