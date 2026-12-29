import { z } from 'zod';
import { idSchema, isoDateTimeSchema, moneySchema, paginationSchema } from './common';

/* -------------------------------------------------------------------------- */
/* Inventory                                                                    */
/* -------------------------------------------------------------------------- */

export const availabilityItemSchema = z
  .object({
    stockItemId: z.string().nullable().optional(),
    sku: z.string().nullable().optional(),
    available: z.number().int().min(0).nullable().optional(),
    inStock: z.boolean().nullable().optional(),
  })
  .loose();

export type AvailabilityItem = z.infer<typeof availabilityItemSchema>;

export const bulkAvailabilityResponseSchema = z.object({
  items: z.array(availabilityItemSchema),
});

/* -------------------------------------------------------------------------- */
/* Carts                                                                       */
/* -------------------------------------------------------------------------- */

export const cartLineInputSchema = z
  .object({
    stockItemId: z.string().min(1).max(120),
    quantity: z.number().int().min(1).max(999),
  })
  .strict();

export type CartLineInput = z.infer<typeof cartLineInputSchema>;

export const cartQuoteLineSchema = z
  .object({
    stockItemId: z.string(),
    quantity: z.number().int(),
    unitPrice: moneySchema.nullable().optional(),
    lineTotal: moneySchema.nullable().optional(),
    available: z.number().int().nullable().optional(),
    sufficient: z.boolean().nullable().optional(),
    title: z.string().nullable().optional(),
    variant: z.string().nullable().optional(),
    sku: z.string().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
  })
  .loose();

export type CartQuoteLine = z.infer<typeof cartQuoteLineSchema>;

export const couponStateSchema = z
  .object({
    code: z.string(),
    valid: z.boolean().nullable().optional(),
    message: z.string().nullable().optional(),
  })
  .loose();

export const cartSchema = z
  .object({
    id: idSchema,
    items: z.array(
      z
        .object({
          stockItemId: z.string(),
          quantity: z.number().int().min(0),
        })
        .loose(),
    ),
    couponCode: z.string().nullable().optional(),
    expiresAt: isoDateTimeSchema.nullable().optional(),
    cartToken: z.string().optional(),
    quote: z
      .object({
        currency: z.string().optional(),
        subtotal: moneySchema.nullable().optional(),
        discount: moneySchema.nullable().optional(),
        items: z.array(cartQuoteLineSchema).optional(),
        coupon: couponStateSchema.nullable().optional(),
      })
      .loose()
      .nullable()
      .optional(),
  })
  .loose();

export type Cart = z.infer<typeof cartSchema>;

export const quoteSchema = z
  .object({
    currency: z.string().nullable().optional(),
    subtotal: moneySchema,
    discount: moneySchema.nullable().optional(),
    deliveryCharge: moneySchema.nullable().optional(),
    total: moneySchema.nullable().optional(),
    coupon: couponStateSchema.nullable().optional(),
    items: z.array(cartQuoteLineSchema).optional(),
  })
  .loose();

export type Quote = z.infer<typeof quoteSchema>;

export const couponSchema = z
  .object({
    code: z.string(),
    discountType: z.string().nullable().optional(),
    discountValue: z.string().nullable().optional(),
    minimumOrderAmount: moneySchema.nullable().optional(),
    endsAt: isoDateTimeSchema.nullable().optional(),
    description: z.string().nullable().optional(),
  })
  .loose();

export type Coupon = z.infer<typeof couponSchema>;

export const couponValidationSchema = z
  .object({
    valid: z.boolean(),
    code: z.string().nullable().optional(),
    discountType: z.string().nullable().optional(),
    discountValue: z.string().nullable().optional(),
    discountAmount: moneySchema.nullable().optional(),
    message: z.string().nullable().optional(),
  })
  .loose();

/* -------------------------------------------------------------------------- */
/* Shipping                                                                    */
/* -------------------------------------------------------------------------- */

export const shippingMethodsSchema = z
  .object({
    currency: z.string().nullable().optional(),
    deliveryChargeSource: z.string().nullable().optional(),
    defaultDeliveryCharge: moneySchema.nullable().optional(),
    groups: z.array(
      z
        .object({
          id: z.string(),
          name: z.string().nullable().optional(),
          priority: z.number().nullable().optional(),
          deliveryCharge: moneySchema,
          districts: z.array(z.string()),
        })
        .loose(),
    ),
  })
  .loose();

export type ShippingMethods = z.infer<typeof shippingMethodsSchema>;

export const shippingQuoteSchema = z
  .object({
    deliveryCharge: moneySchema,
    district: z.string().nullable().optional(),
    source: z.string().nullable().optional(),
    groupName: z.string().nullable().optional(),
    currency: z.string().nullable().optional(),
  })
  .loose();

export type ShippingQuote = z.infer<typeof shippingQuoteSchema>;

/* -------------------------------------------------------------------------- */
/* Orders                                                                      */
/* -------------------------------------------------------------------------- */

export const orderLineSchema = z
  .object({
    id: z.string().nullable().optional(),
    title: z.string(),
    variant: z.string().nullable().optional(),
    sku: z.string().nullable().optional(),
    quantity: z.number().int(),
    unitPrice: moneySchema.nullable().optional(),
    lineTotal: moneySchema.nullable().optional(),
    status: z.string().nullable().optional(),
    statusLabel: z.string().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
  })
  .loose();

export type OrderLine = z.infer<typeof orderLineSchema>;

export const orderSchema = z
  .object({
    id: idSchema,
    code: z.string(),
    status: z.string().nullable().optional(),
    statusLabel: z.string().nullable().optional(),
    paymentMethod: z.string().nullable().optional(),
    paymentStatus: z.string().nullable().optional(),
    currency: z.string().nullable().optional(),
    subtotal: moneySchema.nullable().optional(),
    discount: moneySchema.nullable().optional(),
    deliveryCharge: moneySchema.nullable().optional(),
    customerCollectable: moneySchema.nullable().optional(),
    total: moneySchema.nullable().optional(),
    purchaseEventId: z.string().nullable().optional(),
    createdAt: isoDateTimeSchema.nullable().optional(),
    updatedAt: isoDateTimeSchema.nullable().optional(),
    items: z.array(orderLineSchema).optional(),
    customerName: z.string().nullable().optional(),
    customerPhone: z.string().nullable().optional(),
    deliveryAddress: z.string().nullable().optional(),
    deliveryDistrict: z.string().nullable().optional(),
    deliveryUpazila: z.string().nullable().optional(),
    deliveryNote: z.string().nullable().optional(),
  })
  .loose();

export type Order = z.infer<typeof orderSchema>;

export const orderListResponseSchema = z.object({
  orders: z.array(orderSchema),
  pagination: paginationSchema,
});

export const trackingTimelineEntrySchema = z
  .object({
    status: z.string(),
    label: z.string().nullable().optional(),
    scope: z.string().nullable().optional(),
    at: isoDateTimeSchema.nullable().optional(),
  })
  .loose();

export const orderTrackingSchema = orderSchema.extend({
  courierStatus: z.string().nullable().optional(),
  tracking: z
    .object({
      provider: z.string().nullable().optional(),
      trackingCode: z.string().nullable().optional(),
      trackingUrl: z.string().nullable().optional(),
      status: z.string().nullable().optional(),
      submittedAt: isoDateTimeSchema.nullable().optional(),
    })
    .loose()
    .nullable()
    .optional(),
  timeline: z.array(trackingTimelineEntrySchema).nullable().optional(),
});

export type OrderTracking = z.infer<typeof orderTrackingSchema>;

/* -------------------------------------------------------------------------- */
/* Customers                                                                   */
/* -------------------------------------------------------------------------- */

export const customerAddressSchema = z
  .object({
    id: idSchema.optional(),
    label: z.string().nullable().optional(),
    addressLine: z.string(),
    district: z.string(),
    upazila: z.string().nullable().optional(),
    postCode: z.string().nullable().optional(),
    isDefault: z.boolean().nullable().optional(),
  })
  .loose();

export type CustomerAddress = z.infer<typeof customerAddressSchema>;

export const customerSchema = z
  .object({
    id: idSchema,
    name: z.string(),
    email: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    altPhone: z.string().nullable().optional(),
    addresses: z.array(customerAddressSchema).nullable().optional(),
    createdAt: isoDateTimeSchema.nullable().optional(),
  })
  .loose();

export type Customer = z.infer<typeof customerSchema>;

export const customerSessionSchema = z.object({
  customer: customerSchema,
  customerToken: z.string().min(1),
  expiresAt: isoDateTimeSchema.nullable().optional(),
});

export type CustomerSession = z.infer<typeof customerSessionSchema>;

/* -------------------------------------------------------------------------- */
/* Wishlist                                                                    */
/* -------------------------------------------------------------------------- */

export const wishlistSchema = z
  .object({
    wishlist: z
      .object({
        id: z.string().nullable().optional(),
        items: z.array(
          z
            .object({
              productId: z.string(),
              title: z.string().nullable().optional(),
              imageUrl: z.string().nullable().optional(),
              slug: z.string().nullable().optional(),
              priceFrom: moneySchema.nullable().optional(),
              inStock: z.boolean().nullable().optional(),
              addedAt: isoDateTimeSchema.nullable().optional(),
            })
            .loose(),
        ),
      })
      .loose(),
    guestToken: z.string().nullable().optional(),
  })
  .loose();

export type Wishlist = z.infer<typeof wishlistSchema>;
