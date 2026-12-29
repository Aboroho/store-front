import 'server-only';
import { cookies } from 'next/headers';
import { seal, unseal } from '@/lib/security/sealed-cookie';
import type { CartLineMetaMap } from '@/lib/bms/mappers';
import { COOKIE_NAMES, defaultCookieOptions } from './cookies';

/**
 * Cart capability storage.
 *
 * `cartId` + `cartToken` are the BMS cart credentials. The token cannot be
 * retrieved again from BMS, so it is sealed into an HttpOnly cookie.
 *
 * The second cookie holds *presentation* metadata only (title, variant, image,
 * product slug) captured when the shopper added the line, because the cart read
 * response is not guaranteed to include product titles. It is never used for
 * pricing or stock — those always come from the BMS quote.
 */

export interface StoredCart {
  cartId: string;
  cartToken: string;
  expiresAt?: string;
  createdAt: number;
  /**
   * Optimistic badge count maintained when the shopper mutates the cart.
   * The cart page always re-reads the authoritative cart from BMS.
   */
  itemCount?: number;
}

const CART_TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_META_ENTRIES = 24;
const MAX_META_STRING = 180;

function cartTtl(expiresAt?: string): number {
  if (!expiresAt) return CART_TTL_SECONDS;
  const millis = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(millis) || millis <= 0) return 60 * 5;
  return Math.min(Math.floor(millis / 1000), CART_TTL_SECONDS);
}

export async function saveCart(record: Omit<StoredCart, 'createdAt' | 'itemCount'>): Promise<void> {
  const bag = await cookies();
  const stored: StoredCart = { ...record, createdAt: Date.now() };
  bag.set(COOKIE_NAMES.cart, seal(stored), defaultCookieOptions({ maxAge: cartTtl(record.expiresAt) }));
}

export async function getStoredCart(): Promise<StoredCart | null> {
  const bag = await cookies();
  const stored = unseal<StoredCart>(bag.get(COOKIE_NAMES.cart)?.value);
  if (!stored?.cartId || !stored.cartToken) return null;
  if (stored.expiresAt && Date.parse(stored.expiresAt) <= Date.now()) return null;
  return stored;
}

export async function setCartItemCount(itemCount: number): Promise<void> {
  const stored = await getStoredCart();
  if (!stored) return;
  const bag = await cookies();
  const count = Math.max(0, Math.floor(itemCount));
  bag.set(
    COOKIE_NAMES.cart,
    seal({ ...stored, itemCount: count }),
    defaultCookieOptions({ maxAge: cartTtl(stored.expiresAt) }),
  );
  // Non-sensitive badge hint that lets the (statically rendered) header show a count
  // without reading the sealed capability cookie or calling BMS on every page.
  bag.set(COOKIE_NAMES.cartCount, String(count), {
    ...defaultCookieOptions({ httpOnly: false, maxAge: cartTtl(stored.expiresAt) }),
  });
}

export async function getCartBadgeCount(): Promise<number> {
  const stored = await getStoredCart();
  return stored?.itemCount ?? 0;
}

export async function clearCartCookie(): Promise<void> {
  const bag = await cookies();
  bag.set(COOKIE_NAMES.cart, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
  bag.set(COOKIE_NAMES.cartMeta, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
  bag.set(COOKIE_NAMES.cartCount, '', { ...defaultCookieOptions({ httpOnly: false, maxAge: 0 }), path: '/' });
}

function sanitizeMeta(meta: Record<string, string | undefined>): Record<string, string> {
  const output: Record<string, string> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (typeof value === 'string' && value.trim()) output[key] = value.trim().slice(0, MAX_META_STRING);
  }
  return output;
}

export async function getCartMeta(): Promise<CartLineMetaMap> {
  const bag = await cookies();
  const meta = unseal<CartLineMetaMap>(bag.get(COOKIE_NAMES.cartMeta)?.value);
  return meta && typeof meta === 'object' ? meta : {};
}

export async function setCartLineMeta(stockItemId: string, meta: Record<string, string | undefined>) {
  const bag = await cookies();
  const current = await getCartMeta();
  const next: CartLineMetaMap = {
    ...current,
    [stockItemId]: {
      title: meta.title?.slice(0, MAX_META_STRING) ?? 'Item',
      variant: meta.variant?.slice(0, MAX_META_STRING),
      imageUrl: meta.imageUrl?.slice(0, 500),
      productSlug: meta.productSlug?.slice(0, MAX_META_STRING),
      sku: meta.sku?.slice(0, MAX_META_STRING),
    },
  };
  // Bound the cookie size and keep the most recently touched lines.
  const entries = Object.entries(next).slice(-MAX_META_ENTRIES);
  bag.set(
    COOKIE_NAMES.cartMeta,
    seal(Object.fromEntries(entries)),
    defaultCookieOptions({ maxAge: cartTtl() }),
  );
}

export async function pruneCartLineMeta(activeStockItemIds: string[]): Promise<void> {
  const current = await getCartMeta();
  const next = Object.fromEntries(
    Object.entries(current).filter(([stockItemId]) => activeStockItemIds.includes(stockItemId)),
  );
  if (Object.keys(next).length === Object.keys(current).length) return;
  const bag = await cookies();
  bag.set(COOKIE_NAMES.cartMeta, seal(next), defaultCookieOptions({ maxAge: cartTtl() }));
}

export { sanitizeMeta };
