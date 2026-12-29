import { z } from 'zod';
import { moneySchema } from './common';
import { cartLineInputSchema } from './commerce';

/**
 * Outgoing request schemas. Every schema is `.strict()` so that a payload with an
 * undocumented field fails locally (and in tests) instead of being rejected by BMS.
 */

const itemsSchema = z
  .array(cartLineInputSchema)
  .min(1, 'Add at least one item.')
  .max(50, 'A cart can hold at most 50 lines.')
  .refine(
    (items) => new Set(items.map((item) => item.stockItemId)).size === items.length,
    'Duplicate stock items must be combined into one line.',
  );

export const cartUpdateRequestSchema = z
  .object({
    items: itemsSchema.optional(),
    couponCode: z.string().min(1).max(80).nullable().optional(),
  })
  .strict()
  .refine((value) => value.items !== undefined || value.couponCode !== undefined, {
    message: 'At least one cart field must be supplied.',
  });

export type CartUpdateRequest = z.infer<typeof cartUpdateRequestSchema>;

export const couponCodeRequestSchema = z.object({ code: z.string().min(1).max(80) }).strict();

export const cartMergeRequestSchema = z
  .object({
    sourceCartId: z.string().min(1).max(120),
    sourceCartToken: z.string().min(1).max(500),
  })
  .strict();

export const quoteRequestSchema = z
  .object({
    items: itemsSchema,
    couponCode: z.string().min(1).max(80).optional(),
    deliveryDistrict: z.string().min(1).max(120).optional(),
  })
  .strict();

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export const couponValidateRequestSchema = z
  .object({ code: z.string().min(1).max(80), subtotal: moneySchema })
  .strict();

export const shippingQuoteRequestSchema = z
  .object({ subtotal: moneySchema, district: z.string().min(1).max(120) })
  .strict();

export const bulkAvailabilityRequestSchema = z.union([
  z.object({ stockItemIds: z.array(z.string().min(1)).min(1).max(100) }).strict(),
  z.object({ skus: z.array(z.string().min(1)).min(1).max(100) }).strict(),
]);

/**
 * `POST /orders` — only documented fields. Prices, totals, delivery charges,
 * store identity and courier identity are never sent by the storefront.
 */
export const orderCreateRequestSchema = z
  .object({
    items: itemsSchema,
    customerName: z.string().min(2).max(150),
    customerPhone: z.string().min(6).max(32),
    customerAltPhone: z.string().min(6).max(32).nullable().optional(),
    deliveryAddress: z.string().min(3).max(500),
    deliveryDistrict: z.string().min(1).max(120),
    deliveryUpazila: z.string().min(1).max(120).optional(),
    deliveryNote: z.string().max(500).nullable().optional(),
    paymentMethod: z.literal('COD').optional(),
    externalOrderId: z.string().min(1).max(120).optional(),
    purchaseEventId: z.string().min(1).max(160).optional(),
    couponCode: z.string().min(1).max(80).optional(),
  })
  .strict();

export type OrderCreateRequest = z.infer<typeof orderCreateRequestSchema>;

export const orderCancelRequestSchema = z
  .object({ reason: z.string().min(5).max(500) })
  .strict();

export const customerRegisterSchema = z
  .object({
    name: z.string().min(2).max(150),
    email: z.string().email().max(191),
    phone: z.string().min(6).max(32),
    password: z.string().min(10).max(128),
    addresses: z.array(z.unknown()).max(10).optional(),
  })
  .strict();

export const customerLoginSchema = z
  .object({ login: z.string().min(3).max(191), password: z.string().min(1).max(128) })
  .strict();

export const customerUpdateSchema = z
  .object({
    name: z.string().min(2).max(150).optional(),
    phone: z.string().min(6).max(32).optional(),
    altPhone: z.string().min(6).max(32).nullable().optional(),
    email: z.string().email().max(191).optional(),
    addresses: z
      .array(
        z
          .object({
            label: z.string().max(80).optional(),
            addressLine: z.string().min(3).max(500),
            district: z.string().min(1).max(120),
            upazila: z.string().min(1).max(120).optional(),
            postCode: z.string().max(20).optional(),
            isDefault: z.boolean().optional(),
          })
          .strict(),
      )
      .max(10)
      .optional(),
  })
  .strict();

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(10).max(128),
  })
  .strict();

export const passwordResetRequestSchema = z
  .object({
    email: z.string().email().max(191),
    resetPath: z.string().startsWith('/').max(200).optional(),
  })
  .strict();

export const passwordResetConfirmSchema = z
  .object({ token: z.string().min(1).max(500), password: z.string().min(10).max(128) })
  .strict();

export const reviewCreateSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    title: z.string().max(200).optional(),
    body: z.string().min(3).max(2000),
    authorName: z.string().min(2).max(150).optional(),
  })
  .strict();

export const wishlistAddSchema = z.object({ productId: z.string().min(1).max(120) }).strict();

export const wishlistMergeSchema = z.object({ guestToken: z.string().min(1).max(500) }).strict();

export const trackingEventSchema = z
  .object({
    platform: z.enum(['meta', 'google', 'tiktok']),
    event_name: z.enum([
      'PageView',
      'ViewContent',
      'Search',
      'AddToCart',
      'RemoveFromCart',
      'ViewCart',
      'InitiateCheckout',
      'AddPaymentInfo',
      'AddShippingInfo',
      'Purchase',
      'Login',
      'Lead',
      'CompleteRegistration',
    ]),
    event_id: z.string().min(1).max(160),
    event_time: z.number().int().optional(),
    page_url: z.string().url().optional(),
    referrer: z.string().url().optional(),
    search_string: z.string().max(200).optional(),
    content_ids: z.array(z.string().min(1)).max(50).optional(),
    content_name: z.string().max(200).optional(),
    content_type: z.string().max(40).optional(),
    value: moneySchema.optional(),
    currency: z.literal('BDT').optional(),
  })
  .strict();

export type TrackingEventInput = z.infer<typeof trackingEventSchema>;

export const trackingHeartbeatSchema = z
  .object({
    visitorId: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/),
    sessionId: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/),
  })
  .strict();
