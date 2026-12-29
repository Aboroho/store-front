import 'server-only';
import { createHash } from 'node:crypto';
import {
  createOrder,
  getCartQuote,
  getPaymentMethods,
  getSiteConfig,
  validateCart,
} from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import type { Order, Quote } from '@/lib/bms/types';
import { PublicApiError } from '@/lib/api/public-error';
import type { CartView } from '@/features/cart/types';
import { finalizeCartAfterOrder, getCartForDisplay, getCartSnapshot } from '@/features/cart/service';
import { getCurrentCustomer } from '@/lib/session/customer';
import {
  getCheckoutAttempt,
  getLastOrder,
  markAttemptCompleted,
  saveLastOrder,
} from '@/lib/session/checkout';
import { normalizeBdPhone, type CheckoutPayload } from './schema';
import { listDistricts, type DistrictOption } from './locations';

/**
 * Checkout orchestration. Prices, discounts, stock sufficiency, delivery charge and
 * the final collectable amount always come from BMS; the storefront only supplies
 * the shopper's delivery details and the cart line identifiers.
 */

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function canonicalise(value: Record<string, unknown>): string {
  const sortedKeys = Object.keys(value).sort();
  return JSON.stringify(
    Object.fromEntries(
      sortedKeys
        .filter((key) => value[key] !== undefined && value[key] !== null && value[key] !== '')
        .map((key) => [key, value[key]]),
    ),
  );
}

export interface CheckoutContext {
  cart: CartView | null;
  districts: DistrictOption[];
  customerName?: string;
  customerPhone?: string;
  customerAltPhone?: string;
  defaultAddress?: { addressLine: string; district: string; upazila?: string };
  codEnabled: boolean;
  guestCheckoutEnabled: boolean;
  isSignedIn: boolean;
}

export async function getCheckoutContext(): Promise<CheckoutContext> {
  const [siteResult, cartResult, districtsResult, customerResult] = await Promise.allSettled([
    getSiteConfig(),
    getCartForDisplay(),
    listDistricts(),
    getCurrentCustomer(),
  ]);

  const site = siteResult.status === 'fulfilled' ? siteResult.value : null;
  const cart = cartResult.status === 'fulfilled' ? cartResult.value : null;
  const districts = districtsResult.status === 'fulfilled' ? districtsResult.value : [];
  const customer = customerResult.status === 'fulfilled' ? customerResult.value : null;

  const defaultAddress =
    customer?.addresses.find((address) => address.isDefault) ?? customer?.addresses[0];

  return {
    cart,
    districts,
    customerName: customer?.name,
    customerPhone: customer?.phone,
    customerAltPhone: customer?.altPhone,
    defaultAddress: defaultAddress
      ? {
          addressLine: defaultAddress.addressLine,
          district: defaultAddress.district,
          upazila: defaultAddress.upazila,
        }
      : undefined,
    codEnabled: site?.codEnabled ?? false,
    guestCheckoutEnabled: site?.guestCheckoutEnabled ?? true,
    isSignedIn: Boolean(customer),
  };
}

/**
 * Delivery + totals quote for the current cart. The district is the only shopper
 * input; line items always come from the BMS cart.
 */
export async function quoteCheckoutCart(district?: string): Promise<Quote | null> {
  const snapshot = await getCartSnapshot();
  if (!snapshot || snapshot.cart.items.length === 0) return null;

  const items = snapshot.cart.items.map((item) => ({
    stockItemId: item.stockItemId,
    quantity: item.quantity,
  }));

  if (!district) {
    return getCartQuote({
      items,
      ...(snapshot.cart.couponCode ? { couponCode: snapshot.cart.couponCode } : {}),
    });
  }

  return getCartQuote({
    items,
    deliveryDistrict: district,
    ...(snapshot.cart.couponCode ? { couponCode: snapshot.cart.couponCode } : {}),
  });
}

async function assertCashOnDeliveryAvailable(): Promise<void> {
  const site = await getSiteConfig();
  if (!site.codEnabled) {
    console.error(
      JSON.stringify({
        level: 'error',
        scope: 'checkout',
        code: 'COD_DISABLED',
        message: 'The BMS site configuration has cash on delivery disabled; refusing to create an order.',
      }),
    );
    throw new PublicApiError(
      'COD_DISABLED',
      'Cash on delivery is not available at the moment. Please contact us and we will help you place the order.',
    );
  }

  try {
    const payments = await getPaymentMethods();
    const cod = payments.methods.find((method) => method.id.toUpperCase() === 'COD');
    if (cod && cod.enabled === false) {
      throw new PublicApiError(
        'COD_DISABLED',
        'Cash on delivery is not available at the moment. Please contact us and we will help you place the order.',
      );
    }
  } catch (error) {
    if (error instanceof PublicApiError) throw error;
    if (!isBmsError(error)) throw error;
    // Payment-method discovery is advisory: /site already confirmed COD is enabled.
  }
}

export interface PlaceOrderResult {
  order: Order;
  /** True when the response is the original order returned for a retried attempt. */
  replayed: boolean;
}

/**
 * Places a COD order.
 *
 * Reliability guarantees:
 *  - the cart is re-validated first, so stale stock or prices surface before ordering;
 *  - a stable Idempotency-Key is reused for an identical retry, so a timeout can never
 *    create a duplicate order;
 *  - only documented fields are submitted — never prices, totals or delivery charges.
 */
export async function placeOrder(values: CheckoutPayload): Promise<PlaceOrderResult> {
  await assertCashOnDeliveryAvailable();

  const site = await getSiteConfig();
  const customer = await getCurrentCustomer();
  if (!site.guestCheckoutEnabled && !customer) {
    throw new PublicApiError('AUTH_REQUIRED', 'Please sign in to place this order.');
  }

  const phone = normalizeBdPhone(values.customerPhone);
  if (!phone) {
    throw new PublicApiError('VALIDATION', 'Enter a valid Bangladeshi mobile number.', {
      fieldErrors: { customerPhone: 'Enter a valid Bangladeshi mobile number.' },
    });
  }
  const altPhone = values.customerAltPhone ? normalizeBdPhone(values.customerAltPhone) : null;
  if (values.customerAltPhone && !altPhone) {
    throw new PublicApiError('VALIDATION', 'Enter a valid alternative mobile number.', {
      fieldErrors: { customerAltPhone: 'Enter a valid mobile number.' },
    });
  }

  const details = {
    customerName: values.customerName.trim(),
    customerPhone: phone,
    customerAltPhone: altPhone,
    deliveryAddress: values.deliveryAddress.trim(),
    deliveryDistrict: values.deliveryDistrict.trim(),
    deliveryUpazila: values.deliveryUpazila?.trim() ?? null,
    deliveryNote: values.deliveryNote?.trim() ?? null,
  };
  const detailsHash = sha256(canonicalise(details));

  // A retry of an attempt that already completed (the response was lost, the shopper
  // tapped twice, or the cart has since been consumed) returns the original order
  // instead of placing a second one.
  const completed = await getCheckoutAttempt();
  if (completed?.completedOrderCode && completed.detailsHash === detailsHash) {
    const lastOrder = await getLastOrder(completed.completedOrderCode);
    if (lastOrder) {
      return { order: lastOrder.order as Order, replayed: true };
    }
  }

  const snapshot = await getCartSnapshot();
  if (!snapshot || snapshot.cart.items.length === 0) {
    throw new PublicApiError('CART_EXPIRED', 'Your cart is empty. Add an item to continue.');
  }

  const validation = await validateCart(snapshot.stored).catch((error: unknown) => {
    if (isBmsError(error) && (error.status === 401 || error.status === 404)) {
      throw new PublicApiError('CART_EXPIRED', 'Your cart has expired. Please add your items again.');
    }
    throw error;
  });

  if (validation.items?.some((item) => item.sufficient === false)) {
    throw new PublicApiError(
      'STOCK_UNAVAILABLE',
      'Some items in your cart are no longer available in the quantity you selected. Please review your cart.',
    );
  }

  const items = snapshot.cart.items.map((item) => ({
    stockItemId: item.stockItemId,
    quantity: item.quantity,
  }));

  const basePayload = {
    items,
    customerName: details.customerName,
    customerPhone: details.customerPhone,
    ...(altPhone ? { customerAltPhone: altPhone } : {}),
    deliveryAddress: details.deliveryAddress,
    deliveryDistrict: details.deliveryDistrict,
    ...(details.deliveryUpazila ? { deliveryUpazila: details.deliveryUpazila } : {}),
    ...(details.deliveryNote ? { deliveryNote: details.deliveryNote } : {}),
    paymentMethod: 'COD' as const,
    ...(snapshot.cart.couponCode ? { couponCode: snapshot.cart.couponCode } : {}),
  };

  /**
   * The idempotency key is derived from the cart capability and the canonical
   * payload, never from randomness or a cookie the client could lose. Repeating the
   * same attempt therefore repeats the same key, and BMS replays the stored order
   * instead of creating a second one. It is always 8-120 characters and stable across
   * retries, as BMS requires.
   */
  const bodyHash = sha256(canonicalise(basePayload));
  const idempotencyKey = `ck_${sha256(`${snapshot.stored.cartId}|${bodyHash}`)}`;
  const suffix = idempotencyKey.slice(-12).toUpperCase();

  const payload = {
    ...basePayload,
    externalOrderId: `WEB-${suffix}`,
    purchaseEventId: `pur_${suffix}`,
  };

  const order = await createOrder(payload, idempotencyKey);
  await saveLastOrder(order);
  await markAttemptCompleted(
    { key: idempotencyKey, bodyHash, detailsHash, createdAt: Date.now() },
    order,
  );
  await finalizeCartAfterOrder();

  return { order, replayed: false };
}

export function humaniseOrderReference(code: string): string {
  return code.toUpperCase();
}
