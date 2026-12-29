import 'server-only';
import { cookies } from 'next/headers';
import { seal, unseal } from '@/lib/security/sealed-cookie';
import type { Order } from '@/lib/bms/types';
import { COOKIE_NAMES, defaultCookieOptions } from './cookies';

/**
 * Checkout attempt state.
 *
 * Reliability rule: the `Idempotency-Key` for a checkout attempt is *derived*, not
 * random — `ck_` + SHA-256(cartId + canonical payload). Consequences:
 *   - a double tap, a refresh or a retry after a network timeout produces the very
 *     same key, even if the first request is still in flight (no cookie race);
 *   - a genuinely different attempt (different cart, quantity, address or coupon)
 *     derives a different key;
 *   - BMS replays its stored order for a repeated key, so a duplicate order cannot be
 *     created by a retry.
 *
 * The sealed cookie is only a short-lived memo of the *completed* attempt, so a retry
 * after the cart has been consumed can still return the original order instead of
 * failing with "cart expired".
 */

const ATTEMPT_TTL_SECONDS = 60 * 60 * 6;
const LAST_ORDER_TTL_SECONDS = 60 * 30;

export interface CheckoutAttempt {
  key: string;
  bodyHash: string;
  /** Fingerprint of the shopper/delivery details, used to recognise a retry. */
  detailsHash: string;
  createdAt: number;
  completedOrderCode?: string;
  completedOrderId?: string;
  completedAt?: number;
}

export async function getCheckoutAttempt(): Promise<CheckoutAttempt | null> {
  const bag = await cookies();
  return unseal<CheckoutAttempt>(bag.get(COOKIE_NAMES.checkout)?.value) ?? null;
}

export async function saveCheckoutAttempt(attempt: CheckoutAttempt): Promise<void> {
  const bag = await cookies();
  bag.set(
    COOKIE_NAMES.checkout,
    seal(attempt),
    defaultCookieOptions({ maxAge: ATTEMPT_TTL_SECONDS }),
  );
}

/** The completed attempt whose payload matches this retry, if any. */
export async function getCompletedAttempt(bodyHash: string): Promise<CheckoutAttempt | null> {
  const attempt = await getCheckoutAttempt();
  if (!attempt?.completedOrderCode) return null;
  if (attempt.bodyHash !== bodyHash) return null;
  return attempt;
}

export async function markAttemptCompleted(
  attempt: { key: string; bodyHash: string; detailsHash: string; createdAt: number },
  order: { id: string; code: string },
): Promise<void> {
  await saveCheckoutAttempt({
    ...attempt,
    completedOrderCode: order.code,
    completedOrderId: order.id,
    completedAt: Date.now(),
  });
}

export async function clearCheckoutAttempt(): Promise<void> {
  const bag = await cookies();
  bag.set(COOKIE_NAMES.checkout, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
}

export interface LastOrderRecord {
  order: Pick<
    Order,
    | 'id'
    | 'code'
    | 'status'
    | 'statusLabel'
    | 'paymentMethod'
    | 'paymentStatus'
    | 'currency'
    | 'subtotal'
    | 'discount'
    | 'deliveryCharge'
    | 'customerCollectable'
    | 'total'
    | 'createdAt'
    | 'items'
    | 'customerName'
    | 'customerPhone'
    | 'deliveryAddress'
    | 'deliveryDistrict'
    | 'deliveryUpazila'
    | 'deliveryNote'
  >;
  savedAt: number;
}

/**
 * The confirmed order response is cached briefly in a sealed cookie so the
 * confirmation page can render the authoritative BMS response without a second
 * (guest-inaccessible) API call. It is never treated as an order record.
 */
export async function saveLastOrder(order: Order): Promise<void> {
  const bag = await cookies();
  const record: LastOrderRecord = {
    order: {
      id: order.id,
      code: order.code,
      status: order.status ?? undefined,
      statusLabel: order.statusLabel ?? undefined,
      paymentMethod: order.paymentMethod ?? undefined,
      paymentStatus: order.paymentStatus ?? undefined,
      currency: order.currency ?? undefined,
      subtotal: order.subtotal ?? undefined,
      discount: order.discount ?? undefined,
      deliveryCharge: order.deliveryCharge ?? undefined,
      customerCollectable: order.customerCollectable ?? undefined,
      total: order.total ?? undefined,
      createdAt: order.createdAt ?? undefined,
      items: order.items ?? [],
      customerName: order.customerName ?? undefined,
      customerPhone: order.customerPhone ?? undefined,
      deliveryAddress: order.deliveryAddress ?? undefined,
      deliveryDistrict: order.deliveryDistrict ?? undefined,
      deliveryUpazila: order.deliveryUpazila ?? undefined,
      deliveryNote: order.deliveryNote ?? undefined,
    },
    savedAt: Date.now(),
  };
  bag.set(
    COOKIE_NAMES.lastOrder,
    seal(record),
    defaultCookieOptions({ maxAge: LAST_ORDER_TTL_SECONDS }),
  );
}

export async function getLastOrder(code?: string): Promise<LastOrderRecord | null> {
  const bag = await cookies();
  const record = unseal<LastOrderRecord>(bag.get(COOKIE_NAMES.lastOrder)?.value);
  if (!record?.order) return null;
  if (code && record.order.code !== code) return null;
  return record;
}

export async function clearLastOrder(): Promise<void> {
  const bag = await cookies();
  bag.set(COOKIE_NAMES.lastOrder, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
}
