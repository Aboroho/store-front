import 'server-only';
import {
  applyCoupon,
  createCart,
  getCart,
  getCartQuote,
  removeCoupon,
  updateCart,
  validateCart,
} from '@/lib/bms/endpoints';
import { BmsError, isBmsError } from '@/lib/bms/errors';
import { mapCart, type CartLineMetaMap } from '@/lib/bms/mappers';
import type { Cart, Quote } from '@/lib/bms/types';
import type { CartView } from '@/features/cart/types';
import {
  clearCartCookie,
  getCartMeta,
  getStoredCart,
  pruneCartLineMeta,
  saveCart,
  setCartItemCount,
  setCartLineMeta,
  type StoredCart,
} from '@/lib/session/cart';

/**
 * Cart service.
 *
 * The BMS cart is the single source of truth: local state is never allowed to
 * decide prices, stock or totals. The storefront keeps capabilities in sealed
 * cookies and merges them with the BMS cart response for presentation only.
 */

export const MAX_LINE_QUANTITY = 20;
export const MAX_LINES = 50;

async function readCart(credentials: { cartId: string; cartToken: string }): Promise<Cart | null> {
  try {
    return await getCart(credentials);
  } catch (error) {
    if (isBmsError(error) && (error.status === 401 || error.status === 404)) {
      await clearCartCookie();
      return null;
    }
    throw error;
  }
}

async function ensureCart(): Promise<{ credentials: { cartId: string; cartToken: string }; cart: Cart }> {
  const stored = await getStoredCart();
  if (stored) {
    const cart = await readCart(stored);
    if (cart) {
      return { credentials: { cartId: cart.id, cartToken: stored.cartToken }, cart };
    }
  }

  const created = await createCart();
  if (!created.cartToken) {
    throw new BmsError({
      kind: 'parse',
      operation: 'carts.create',
      message: 'BMS did not return a cart token.',
      code: 'CART_TOKEN_REQUIRED',
    });
  }
  await saveCart({
    cartId: created.id,
    cartToken: created.cartToken,
    expiresAt: created.expiresAt ?? undefined,
  });
  return { credentials: { cartId: created.id, cartToken: created.cartToken }, cart: created };
}

async function toCartView(cart: Cart, meta?: CartLineMetaMap): Promise<CartView> {
  const lineMeta = meta ?? (await getCartMeta());
  let quote: Quote | null = null;
  if (!cart.quote || cart.items.length > 0) {
    quote = await quoteForLines(cart);
  }
  const view = mapCart(cart, lineMeta, quote);
  await setCartItemCount(view.itemCount);
  return view;
}

async function quoteForLines(cart: Cart): Promise<Quote | null> {
  if (cart.items.length === 0) return null;
  try {
    return await getCartQuote({
      items: cart.items.map((item) => ({ stockItemId: item.stockItemId, quantity: item.quantity })),
      ...(cart.couponCode ? { couponCode: cart.couponCode } : {}),
    });
  } catch {
    // A failed quote must never block cart rendering; totals simply stay pending.
    return null;
  }
}

function normalizeQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(Math.max(Math.trunc(quantity), 1), MAX_LINE_QUANTITY);
}

/** Read the cart for display. Returns null when the shopper has no cart yet. */
export async function getCartForDisplay(): Promise<CartView | null> {
  const stored = await getStoredCart();
  if (!stored) return null;
  const cart = await readCart(stored);
  if (!cart) return null;
  await pruneCartLineMeta(cart.items.map((item) => item.stockItemId));
  return toCartView(cart);
}

export interface AddToCartInput {
  stockItemId: string;
  quantity: number;
  meta?: {
    title: string;
    variant?: string;
    imageUrl?: string;
    productSlug?: string;
    sku?: string;
  };
}

export async function addToCart(input: AddToCartInput): Promise<CartView> {
  const { credentials, cart } = await ensureCart();
  const quantity = normalizeQuantity(input.quantity);

  const items = cart.items.map((item) => ({
    stockItemId: item.stockItemId,
    quantity: item.quantity,
  }));
  const existing = items.find((item) => item.stockItemId === input.stockItemId);

  if (existing) {
    existing.quantity = normalizeQuantity(existing.quantity + quantity);
  } else {
    if (items.length >= MAX_LINES) {
      throw new BmsError({
        kind: 'http',
        operation: 'carts.update',
        status: 422,
        code: 'VALIDATION',
        message: 'Cart line limit reached.',
      });
    }
    items.push({ stockItemId: input.stockItemId, quantity });
  }

  if (input.meta) {
    await setCartLineMeta(input.stockItemId, input.meta);
  }

  try {
    const updated = await updateCart(credentials, { items });
    return toCartView(updated);
  } catch (error) {
    if (isBmsError(error) && (error.status === 401 || error.status === 404)) {
      await clearCartCookie();
      // The cart expired mid-session: start a fresh one so the shopper is not blocked.
      const recreated = await ensureCart();
      const updated = await updateCart(recreated.credentials, { items });
      return toCartView(updated);
    }
    throw error;
  }
}

export async function updateCartLine(stockItemId: string, quantity: number): Promise<CartView> {
  const stored = await getStoredCart();
  if (!stored) throw new BmsError({ kind: 'http', operation: 'carts.update', status: 404, code: 'NOT_FOUND', message: 'Cart not found.' });
  const cart = await readCart(stored);
  if (!cart) {
    throw new BmsError({
      kind: 'http',
      operation: 'carts.update',
      status: 401,
      code: 'CART_TOKEN_REQUIRED',
      message: 'Cart expired.',
    });
  }

  const items = cart.items
    .map((item) =>
      item.stockItemId === stockItemId
        ? { stockItemId: item.stockItemId, quantity: normalizeQuantity(quantity) }
        : { stockItemId: item.stockItemId, quantity: item.quantity },
    )
    .filter((item) => item.quantity > 0);

  const updated = await updateCart({ cartId: cart.id, cartToken: stored.cartToken }, { items });
  await pruneCartLineMeta(updated.items.map((item) => item.stockItemId));
  return toCartView(updated);
}

export async function removeCartLine(stockItemId: string): Promise<CartView> {
  return updateCartLine(stockItemId, 0);
}

export async function applyCouponToCart(code: string): Promise<CartView> {
  const stored = await getStoredCart();
  if (!stored) {
    throw new BmsError({ kind: 'http', operation: 'carts.coupon.apply', status: 404, code: 'NOT_FOUND', message: 'Cart not found.' });
  }
  const credentials = { cartId: stored.cartId, cartToken: stored.cartToken };
  await applyCoupon(credentials, code.trim().toUpperCase());
  // The mutation response shape is not documented — re-read the cart, which is authoritative.
  const cart = await readCart(credentials);
  if (!cart) {
    throw new BmsError({ kind: 'http', operation: 'carts.get', status: 401, code: 'CART_TOKEN_REQUIRED', message: 'Cart expired.' });
  }
  return toCartView(cart, await getCartMeta());
}

export async function removeCouponFromCart(): Promise<CartView> {
  const stored = await getStoredCart();
  if (!stored) {
    throw new BmsError({ kind: 'http', operation: 'carts.coupon.remove', status: 404, code: 'NOT_FOUND', message: 'Cart not found.' });
  }
  const credentials = { cartId: stored.cartId, cartToken: stored.cartToken };
  await removeCoupon(credentials);
  const cart = await readCart(credentials);
  if (!cart) {
    throw new BmsError({ kind: 'http', operation: 'carts.get', status: 401, code: 'CART_TOKEN_REQUIRED', message: 'Cart expired.' });
  }
  return toCartView(cart, await getCartMeta());
}

export async function validateCurrentCart(): Promise<Quote | null> {
  const stored = await getStoredCart();
  if (!stored) return null;
  return validateCart({ cartId: stored.cartId, cartToken: stored.cartToken });
}

export interface CartSnapshot {
  stored: StoredCart;
  cart: Cart;
}

/** Used by checkout to obtain the authoritative line list. */
export async function getCartSnapshot(): Promise<CartSnapshot | null> {
  const stored = await getStoredCart();
  if (!stored) return null;
  const cart = await readCart(stored);
  if (!cart) return null;
  return { stored, cart };
}

export async function finalizeCartAfterOrder(): Promise<void> {
  // The cart capability is consumed by the order; discard it locally. Catalogue
  // caches are untouched (availability is re-validated by BMS on every checkout).
  await clearCartCookie();
}
