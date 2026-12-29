import 'server-only';
import { z } from 'zod';
import { bmsData, bmsRequest } from './client';
import { getServerEnv } from './env';
import { CACHE_POLICIES, NO_STORE } from './cache';
import {
  availabilityItemSchema,
  bannerSchema,
  brandSchema,
  bulkAvailabilityResponseSchema,
  cartMergeRequestSchema,
  cartSchema,
  cartUpdateRequestSchema,
  categorySchema,
  couponCodeRequestSchema,
  couponSchema,
  couponValidateRequestSchema,
  couponValidationSchema,
  cmsPageSchema,
  customerAddressSchema,
  customerLoginSchema,
  customerRegisterSchema,
  customerSchema,
  customerSessionSchema,
  customerUpdateSchema,
  healthSchema,
  locationDistrictSchema,
  locationIndexSchema,
  orderCancelRequestSchema,
  orderCreateRequestSchema,
  orderListResponseSchema,
  orderSchema,
  orderTrackingSchema,
  paginationSchema,
  passwordChangeSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  paymentMethodsSchema,
  productDetailResponseSchema,
  productListResponseSchema,
  quoteRequestSchema,
  quoteSchema,
  reviewCreateSchema,
  reviewsResponseSchema,
  searchSuggestionSchema,
  shippingMethodsSchema,
  shippingQuoteRequestSchema,
  shippingQuoteSchema,
  siteConfigSchema,
  trackingConfigSchema,
  trackingEventSchema,
  trackingHeartbeatSchema,
  wishlistAddSchema,
  wishlistMergeSchema,
  wishlistSchema,
  bulkAvailabilityRequestSchema,
  pageSummarySchema,
} from './schemas';

/**
 * Typed endpoint registry.
 *
 * Every BMS operation used by the storefront is declared here exactly once with its
 * HTTP method, path, request schema and response schema. Modules outside
 * `src/lib/bms` must consume these functions rather than calling `bmsRequest`.
 */

/* -------------------------------------------------------------------------- */
/* Types for endpoint arguments                                                */
/* -------------------------------------------------------------------------- */

export interface ProductListQuery {
  q?: string;
  category?: string;
  brand?: string;
  featured?: boolean;
  inStock?: boolean;
  minPrice?: string;
  maxPrice?: string;
  sort?: 'title' | 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  pageSize?: number;
}

export interface PageListQuery {
  page?: number;
  pageSize?: number;
}

export interface CartCredentials {
  cartId: string;
  cartToken: string;
}

export interface CustomerCredentials {
  customerToken: string;
}

export interface WishlistCredentials {
  wishlistToken?: string;
  customerToken?: string;
}

/* -------------------------------------------------------------------------- */
/* System                                                                      */
/* -------------------------------------------------------------------------- */

export function getHealth() {
  return bmsData({
    operation: 'system.health',
    method: 'GET',
    path: '/health',
    schema: healthSchema,
    cache: NO_STORE,
    timeoutMs: 5_000,
  });
}

/* -------------------------------------------------------------------------- */
/* Storefront configuration                                                    */
/* -------------------------------------------------------------------------- */

export function getSiteConfig() {
  return bmsData({
    operation: 'site.get',
    method: 'GET',
    path: '/site',
    schema: siteConfigSchema,
    cache: CACHE_POLICIES.site,
  });
}

export function getLocationsIndex() {
  return bmsData({
    operation: 'locations.index',
    method: 'GET',
    path: '/locations',
    schema: locationIndexSchema,
    cache: CACHE_POLICIES.locations,
  });
}

export function getDistrictLocations(district: string) {
  return bmsData({
    operation: 'locations.district',
    method: 'GET',
    path: '/locations',
    query: { district },
    schema: locationDistrictSchema,
    cache: CACHE_POLICIES.locations,
  });
}

/* -------------------------------------------------------------------------- */
/* Catalogue                                                                   */
/* -------------------------------------------------------------------------- */

export function listCategories() {
  return bmsData({
    operation: 'catalog.categories.list',
    method: 'GET',
    path: '/catalog/categories',
    schema: z.object({ categories: z.array(categorySchema) }),
    cache: CACHE_POLICIES.categories,
  });
}

export function listBrands() {
  return bmsData({
    operation: 'catalog.brands.list',
    method: 'GET',
    path: '/catalog/brands',
    schema: z.object({ brands: z.array(brandSchema) }),
    cache: CACHE_POLICIES.brands,
  });
}

export function listProducts(query: ProductListQuery = {}) {
  return bmsData({
    operation: 'catalog.products.list',
    method: 'GET',
    path: '/catalog/products',
    query: {
      q: query.q,
      category: query.category,
      brand: query.brand,
      featured: query.featured === undefined ? undefined : query.featured,
      inStock: query.inStock === undefined ? undefined : query.inStock,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      sort: query.sort,
      page: query.page,
      pageSize: query.pageSize,
    },
    schema: productListResponseSchema,
    // Free-text search must never be served from a shared cache.
    cache: query.q ? NO_STORE : CACHE_POLICIES.productList,
  });
}

export function getProduct(productIdOrSlug: string) {
  return bmsData({
    operation: 'catalog.products.get',
    method: 'GET',
    path: `/catalog/products/${encodeURIComponent(productIdOrSlug)}`,
    schema: productDetailResponseSchema,
    cache: CACHE_POLICIES.productDetail(productIdOrSlug),
  });
}

export function getRelatedProducts(productIdOrSlug: string, limit = 8) {
  return bmsData({
    operation: 'catalog.products.related',
    method: 'GET',
    path: `/catalog/products/${encodeURIComponent(productIdOrSlug)}/related`,
    query: { limit: Math.min(Math.max(limit, 1), 20) },
    schema: z.object({ products: z.array(productListResponseSchema.shape.products.element) }),
    cache: CACHE_POLICIES.productDetail(productIdOrSlug),
  });
}

const suggestionsPayloadSchema = z
  .object({
    suggestions: z.array(z.union([z.string(), searchSuggestionSchema])).optional(),
    products: z.array(searchSuggestionSchema).optional(),
    items: z.array(z.union([z.string(), searchSuggestionSchema])).optional(),
  })
  .loose();

export type SearchSuggestionResult = {
  label: string;
  slug?: string;
  imageUrl?: string;
  kind: 'product' | 'term';
};

/**
 * `GET /catalog/search/suggestions` — the response shape is not documented in the
 * contract beyond requiring `q`. We parse defensively and normalize.
 */
export async function getSearchSuggestions(query: string): Promise<SearchSuggestionResult[]> {
  const payload = await bmsData({
    operation: 'catalog.search.suggestions',
    method: 'GET',
    path: '/catalog/search/suggestions',
    query: { q: query.slice(0, 100) },
    schema: suggestionsPayloadSchema,
    cache: NO_STORE,
  });

  const raw = payload.suggestions ?? payload.products ?? payload.items ?? [];
  return raw
    .map((entry): SearchSuggestionResult | null => {
      if (typeof entry === 'string') {
        const label = entry.trim();
        return label ? { label, kind: 'term' } : null;
      }
      const label = (entry.title ?? entry.name ?? '').trim();
      if (!label) return null;
      return {
        label,
        slug: entry.slug ?? undefined,
        imageUrl: entry.imageUrl ?? undefined,
        kind: entry.slug ? 'product' : 'term',
      };
    })
    .filter((entry): entry is SearchSuggestionResult => entry !== null)
    .slice(0, 8);
}

/* -------------------------------------------------------------------------- */
/* Inventory                                                                   */
/* -------------------------------------------------------------------------- */

export function getAvailability(params: { stockItemId?: string; sku?: string }) {
  return bmsData({
    operation: 'inventory.availability.get',
    method: 'GET',
    path: '/inventory/availability',
    query: { stockItemId: params.stockItemId, sku: params.sku },
    schema: availabilityItemSchema,
    cache: NO_STORE,
  });
}

export function getBulkAvailability(body: z.input<typeof bulkAvailabilityRequestSchema>) {
  return bmsData({
    operation: 'inventory.availability.bulk',
    method: 'POST',
    path: '/inventory/availability/bulk',
    body: bulkAvailabilityRequestSchema.parse(body),
    schema: bulkAvailabilityResponseSchema,
    cache: NO_STORE,
  });
}

/* -------------------------------------------------------------------------- */
/* Carts                                                                       */
/* -------------------------------------------------------------------------- */

export function createCart() {
  return bmsData({
    operation: 'carts.create',
    method: 'POST',
    path: '/carts',
    schema: cartSchema,
    cache: NO_STORE,
  });
}

export function getCart(credentials: CartCredentials) {
  return bmsData({
    operation: 'carts.get',
    method: 'GET',
    path: `/carts/${encodeURIComponent(credentials.cartId)}`,
    tokens: { cartToken: credentials.cartToken },
    schema: cartSchema,
    cache: NO_STORE,
  });
}

export function updateCart(credentials: CartCredentials, body: z.input<typeof cartUpdateRequestSchema>) {
  return bmsData({
    operation: 'carts.update',
    method: 'PATCH',
    path: `/carts/${encodeURIComponent(credentials.cartId)}`,
    tokens: { cartToken: credentials.cartToken },
    body: cartUpdateRequestSchema.parse(body),
    schema: cartSchema,
    cache: NO_STORE,
  });
}

export function deleteCart(credentials: CartCredentials) {
  return bmsData({
    operation: 'carts.delete',
    method: 'DELETE',
    path: `/carts/${encodeURIComponent(credentials.cartId)}`,
    tokens: { cartToken: credentials.cartToken },
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

export function validateCart(credentials: CartCredentials) {
  return bmsData({
    operation: 'carts.validate',
    method: 'POST',
    path: `/carts/${encodeURIComponent(credentials.cartId)}/validate`,
    tokens: { cartToken: credentials.cartToken },
    schema: quoteSchema,
    cache: NO_STORE,
  });
}

/** Response shape is not documented: callers re-read the cart afterwards. */
export function applyCoupon(credentials: CartCredentials, code: string) {
  return bmsData({
    operation: 'carts.coupon.apply',
    method: 'POST',
    path: `/carts/${encodeURIComponent(credentials.cartId)}/coupon`,
    tokens: { cartToken: credentials.cartToken },
    body: couponCodeRequestSchema.parse({ code }),
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

export function removeCoupon(credentials: CartCredentials) {
  return bmsData({
    operation: 'carts.coupon.remove',
    method: 'DELETE',
    path: `/carts/${encodeURIComponent(credentials.cartId)}/coupon`,
    tokens: { cartToken: credentials.cartToken },
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

export function mergeCart(
  credentials: CartCredentials & CustomerCredentials,
  source: { sourceCartId: string; sourceCartToken: string },
) {
  return bmsData({
    operation: 'carts.merge',
    method: 'POST',
    path: `/carts/${encodeURIComponent(credentials.cartId)}/merge`,
    tokens: { cartToken: credentials.cartToken, customerToken: credentials.customerToken },
    body: cartMergeRequestSchema.parse(source),
    schema: cartSchema,
    cache: NO_STORE,
  });
}

/* -------------------------------------------------------------------------- */
/* Quotes, coupons, shipping, payment methods                                  */
/* -------------------------------------------------------------------------- */

export function getCartQuote(body: z.input<typeof quoteRequestSchema>) {
  return bmsData({
    operation: 'checkout.quote',
    method: 'POST',
    path: '/cart/quote',
    body: quoteRequestSchema.parse(body),
    schema: quoteSchema,
    cache: NO_STORE,
  });
}

export function listCoupons() {
  return bmsData({
    operation: 'coupons.list',
    method: 'GET',
    path: '/coupons',
    schema: z.object({ coupons: z.array(couponSchema) }),
    cache: CACHE_POLICIES.coupons,
  });
}

export function validateCoupon(body: z.input<typeof couponValidateRequestSchema>) {
  return bmsData({
    operation: 'coupons.validate',
    method: 'POST',
    path: '/coupons/validate',
    body: couponValidateRequestSchema.parse(body),
    schema: couponValidationSchema,
    cache: NO_STORE,
  });
}

export function getShippingMethods() {
  return bmsData({
    operation: 'shipping.methods',
    method: 'GET',
    path: '/shipping/methods',
    schema: shippingMethodsSchema,
    cache: CACHE_POLICIES.shippingMethods,
  });
}

export function getShippingQuote(body: z.input<typeof shippingQuoteRequestSchema>) {
  return bmsData({
    operation: 'shipping.quote',
    method: 'POST',
    path: '/shipping/quote',
    body: shippingQuoteRequestSchema.parse(body),
    schema: shippingQuoteSchema,
    cache: NO_STORE,
  });
}

export function getPaymentMethods() {
  return bmsData({
    operation: 'payments.methods',
    method: 'GET',
    path: '/payments/methods',
    schema: paymentMethodsSchema,
    cache: CACHE_POLICIES.paymentMethods,
  });
}

/* -------------------------------------------------------------------------- */
/* Orders                                                                      */
/* -------------------------------------------------------------------------- */

export function createOrder(body: z.input<typeof orderCreateRequestSchema>, idempotencyKey: string) {
  return bmsData({
    operation: 'orders.create',
    method: 'POST',
    path: '/orders',
    body: orderCreateRequestSchema.parse(body),
    idempotencyKey,
    schema: orderSchema,
    cache: NO_STORE,
    timeoutMs: 25_000,
  });
}

export function listOrders(
  credentials: CustomerCredentials,
  query: { page?: number; pageSize?: number } = {},
) {
  return bmsData({
    operation: 'orders.list',
    method: 'GET',
    path: '/orders',
    tokens: { customerToken: credentials.customerToken },
    query: { page: query.page, pageSize: query.pageSize },
    schema: orderListResponseSchema,
    cache: NO_STORE,
  });
}

export function getOrder(credentials: CustomerCredentials, orderId: string) {
  return bmsData({
    operation: 'orders.get',
    method: 'GET',
    path: `/orders/${encodeURIComponent(orderId)}`,
    tokens: { customerToken: credentials.customerToken },
    schema: orderSchema,
    cache: NO_STORE,
  });
}

export function getOrderTracking(credentials: CustomerCredentials, orderId: string) {
  return bmsData({
    operation: 'orders.tracking',
    method: 'GET',
    path: `/orders/${encodeURIComponent(orderId)}/tracking`,
    tokens: { customerToken: credentials.customerToken },
    schema: orderTrackingSchema,
    cache: NO_STORE,
  });
}

export function cancelOrder(
  credentials: CustomerCredentials,
  orderId: string,
  reason: string,
) {
  return bmsData({
    operation: 'orders.cancel',
    method: 'POST',
    path: `/orders/${encodeURIComponent(orderId)}/cancel`,
    tokens: { customerToken: credentials.customerToken },
    body: orderCancelRequestSchema.parse({ reason }),
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

/** Guest tracking. The shape is not fully documented: accept either a wrapped order or a bare one. */
export async function trackGuestOrder(query: { code: string; phone: string }) {
  const payload = await bmsData({
    operation: 'orders.track.guest',
    method: 'GET',
    path: '/orders/track',
    query: { code: query.code, phone: query.phone },
    schema: z.looseObject({ order: orderTrackingSchema.optional() }).and(orderTrackingSchema.partial()),
    cache: NO_STORE,
  });
  const wrapped = (payload as { order?: unknown }).order;
  if (wrapped) return orderTrackingSchema.parse(wrapped);
  return orderTrackingSchema.parse({
    ...payload,
    id: (payload as { id?: string }).id ?? (payload as { code?: string }).code ?? query.code,
    code: (payload as { code?: string }).code ?? query.code,
  });
}

/* -------------------------------------------------------------------------- */
/* Customer accounts                                                           */
/* -------------------------------------------------------------------------- */

export function registerCustomer(body: z.input<typeof customerRegisterSchema>) {
  return bmsData({
    operation: 'customers.register',
    method: 'POST',
    path: '/customers/register',
    body: customerRegisterSchema.parse(body),
    schema: customerSessionSchema,
    cache: NO_STORE,
  });
}

export function loginCustomer(body: z.input<typeof customerLoginSchema>) {
  return bmsData({
    operation: 'customers.login',
    method: 'POST',
    path: '/customers/login',
    body: customerLoginSchema.parse(body),
    schema: customerSessionSchema,
    cache: NO_STORE,
  });
}

export function logoutCustomer(credentials: CustomerCredentials) {
  return bmsData({
    operation: 'customers.logout',
    method: 'POST',
    path: '/customers/logout',
    tokens: { customerToken: credentials.customerToken },
    schema: z.looseObject({ loggedOut: z.boolean().optional() }),
    cache: NO_STORE,
  });
}

export function getCustomer(credentials: CustomerCredentials) {
  const payload = bmsData({
    operation: 'customers.me',
    method: 'GET',
    path: '/customers/me',
    tokens: { customerToken: credentials.customerToken },
    schema: z.looseObject({ customer: customerSchema.optional() }).and(
      customerSchema.partial(),
    ),
    cache: NO_STORE,
  });
  return payload.then((value) => {
    const wrapped = (value as { customer?: unknown }).customer;
    return wrapped ? customerSchema.parse(wrapped) : customerSchema.parse(value);
  });
}

export function updateCustomer(credentials: CustomerCredentials, body: z.input<typeof customerUpdateSchema>) {
  const payload = bmsData({
    operation: 'customers.update',
    method: 'PATCH',
    path: '/customers/me',
    tokens: { customerToken: credentials.customerToken },
    body: customerUpdateSchema.parse(body),
    schema: z.looseObject({ customer: customerSchema.optional() }).and(
      customerSchema.partial(),
    ),
    cache: NO_STORE,
  });
  return payload.then((value) => {
    const wrapped = (value as { customer?: unknown }).customer;
    return wrapped ? customerSchema.parse(wrapped) : customerSchema.parse(value);
  });
}

export function changePassword(credentials: CustomerCredentials, body: z.input<typeof passwordChangeSchema>) {
  return bmsData({
    operation: 'customers.password.change',
    method: 'POST',
    path: '/customers/me/password',
    tokens: { customerToken: credentials.customerToken },
    body: passwordChangeSchema.parse(body),
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

export function listAddresses(credentials: CustomerCredentials) {
  return bmsData({
    operation: 'customers.addresses.list',
    method: 'GET',
    path: '/customers/me/addresses',
    tokens: { customerToken: credentials.customerToken },
    schema: z.union([
      z.object({ addresses: z.array(customerAddressSchema) }),
      z.array(customerAddressSchema),
    ]),
    cache: NO_STORE,
  }).then((value) => (Array.isArray(value) ? value : value.addresses));
}

export function addAddress(credentials: CustomerCredentials, body: z.input<typeof customerAddressSchema>) {
  return bmsData({
    operation: 'customers.addresses.add',
    method: 'POST',
    path: '/customers/me/addresses',
    tokens: { customerToken: credentials.customerToken },
    body: body as Record<string, unknown>,
    schema: customerAddressSchema,
    cache: NO_STORE,
  });
}

export function updateAddress(
  credentials: CustomerCredentials,
  addressId: string,
  body: z.input<typeof customerAddressSchema>,
) {
  return bmsData({
    operation: 'customers.addresses.update',
    method: 'PUT',
    path: `/customers/me/addresses/${encodeURIComponent(addressId)}`,
    tokens: { customerToken: credentials.customerToken },
    body: body as Record<string, unknown>,
    schema: customerAddressSchema,
    cache: NO_STORE,
  });
}

export function deleteAddress(credentials: CustomerCredentials, addressId: string) {
  return bmsData({
    operation: 'customers.addresses.delete',
    method: 'DELETE',
    path: `/customers/me/addresses/${encodeURIComponent(addressId)}`,
    tokens: { customerToken: credentials.customerToken },
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

export function requestPasswordReset(body: z.input<typeof passwordResetRequestSchema>) {
  return bmsData({
    operation: 'customers.password.reset.request',
    method: 'POST',
    path: '/customers/password-reset/request',
    body: passwordResetRequestSchema.parse(body),
    schema: z.looseObject({ requested: z.boolean().optional(), message: z.string().optional() }),
    cache: NO_STORE,
  });
}

export function confirmPasswordReset(body: z.input<typeof passwordResetConfirmSchema>) {
  return bmsData({
    operation: 'customers.password.reset.confirm',
    method: 'POST',
    path: '/customers/password-reset/confirm',
    body: passwordResetConfirmSchema.parse(body),
    schema: z.looseObject({}),
    cache: NO_STORE,
  });
}

/* -------------------------------------------------------------------------- */
/* Reviews                                                                     */
/* -------------------------------------------------------------------------- */

export function listReviews(productId: string, query: PageListQuery = {}) {
  return bmsData({
    operation: 'catalog.reviews.list',
    method: 'GET',
    path: `/catalog/products/${encodeURIComponent(productId)}/reviews`,
    query: { page: query.page, pageSize: Math.min(query.pageSize ?? 10, 50) },
    schema: reviewsResponseSchema,
    cache: CACHE_POLICIES.reviews(productId),
  });
}

export function createReview(productId: string, body: z.input<typeof reviewCreateSchema>) {
  return bmsData({
    operation: 'catalog.reviews.create',
    method: 'POST',
    path: `/catalog/products/${encodeURIComponent(productId)}/reviews`,
    body: reviewCreateSchema.parse(body),
    schema: z.looseObject({
      review: reviewSchemaWithAuthor().optional(),
      status: z.string().optional(),
      submitted: z.boolean().optional(),
    }),
    cache: NO_STORE,
  });
}

function reviewSchemaWithAuthor() {
  return z.looseObject({ id: z.string().optional(), rating: z.number().optional() });
}

/* -------------------------------------------------------------------------- */
/* Wishlist                                                                    */
/* -------------------------------------------------------------------------- */

export function getWishlist(credentials: WishlistCredentials) {
  return bmsData({
    operation: 'wishlist.get',
    method: 'GET',
    path: '/wishlist',
    tokens: {
      wishlistToken: credentials.wishlistToken,
      customerToken: credentials.customerToken,
    },
    schema: wishlistSchema,
    cache: NO_STORE,
  });
}

export function addWishlistItem(credentials: WishlistCredentials, productId: string) {
  return bmsData({
    operation: 'wishlist.items.add',
    method: 'POST',
    path: '/wishlist/items',
    tokens: {
      wishlistToken: credentials.wishlistToken,
      customerToken: credentials.customerToken,
    },
    body: wishlistAddSchema.parse({ productId }),
    schema: wishlistSchema,
    cache: NO_STORE,
  });
}

export function removeWishlistItem(credentials: WishlistCredentials, productId: string) {
  return bmsData({
    operation: 'wishlist.items.remove',
    method: 'DELETE',
    path: `/wishlist/items/${encodeURIComponent(productId)}`,
    tokens: {
      wishlistToken: credentials.wishlistToken,
      customerToken: credentials.customerToken,
    },
    schema: wishlistSchema,
    cache: NO_STORE,
  });
}

export function mergeWishlist(credentials: CustomerCredentials & { guestToken: string }) {
  return bmsData({
    operation: 'wishlist.merge',
    method: 'POST',
    path: '/wishlist/merge',
    tokens: { customerToken: credentials.customerToken },
    body: wishlistMergeSchema.parse({ guestToken: credentials.guestToken }),
    schema: wishlistSchema,
    cache: NO_STORE,
  });
}

/* -------------------------------------------------------------------------- */
/* CMS content                                                                 */
/* -------------------------------------------------------------------------- */

export function listPages() {
  return bmsData({
    operation: 'pages.list',
    method: 'GET',
    path: '/pages',
    schema: z.object({ pages: z.array(pageSummarySchema) }),
    cache: CACHE_POLICIES.pages,
  });
}

/** Supports `If-None-Match`; callers must handle `notModified`. */
export function getPage(slug: string, ifNoneMatch?: string) {
  return bmsRequest({
    operation: 'pages.get',
    method: 'GET',
    path: `/pages/${encodeURIComponent(slug)}`,
    schema: z.object({ page: cmsPageSchema }),
    cache: CACHE_POLICIES.page(slug),
    ifNoneMatch,
  });
}

export function listBanners(placement?: string) {
  return bmsData({
    operation: 'banners.list',
    method: 'GET',
    path: '/banners',
    query: { placement },
    schema: z.object({ banners: z.array(bannerSchema) }),
    cache: CACHE_POLICIES.banners,
  });
}

/* -------------------------------------------------------------------------- */
/* Tracking & analytics                                                        */
/* -------------------------------------------------------------------------- */

export function getTrackingConfig() {
  return bmsData({
    operation: 'tracking.config',
    method: 'GET',
    path: '/tracking/config',
    schema: trackingConfigSchema,
    cache: CACHE_POLICIES.trackingConfig,
  });
}

/**
 * Server-side forwarding of a browser event.
 *
 * When a publishable tracking key (`ec_track_...`) is configured it is forwarded as
 * `X-Ecommerce-Public-Tracking-Key`, which is the narrowest credential that can queue
 * browser events. Otherwise the site API key is used — never the reverse.
 */
export function sendTrackingEvents(events: Array<z.input<typeof trackingEventSchema>>) {
  const parsed = events.map((event) => trackingEventSchema.parse(event));
  const publicKey = getServerEnv().bmsTrackingPublicKey;
  const extraHeaders: Record<string, string> | undefined = publicKey
    ? { 'X-Ecommerce-Public-Tracking-Key': publicKey }
    : undefined;

  if (parsed.length === 1) {
    return bmsData({
      operation: 'tracking.events.create',
      method: 'POST',
      path: '/tracking/events',
      body: parsed[0],
      schema: z.looseObject({}),
      cache: NO_STORE,
      timeoutMs: 4_000,
      extraHeaders,
    });
  }

  return bmsData({
    operation: 'tracking.events.batch',
    method: 'POST',
    path: '/tracking/events/batch',
    body: { events: parsed },
    schema: z.looseObject({}),
    cache: NO_STORE,
    timeoutMs: 4_000,
    extraHeaders,
  });
}

export function sendTrackingEvent(body: z.input<typeof trackingEventSchema>) {
  return sendTrackingEvents([body]);
}

export function sendTrackingHeartbeat(body: z.input<typeof trackingHeartbeatSchema>) {
  return bmsData({
    operation: 'tracking.heartbeat',
    method: 'POST',
    path: '/tracking/heartbeat',
    body: trackingHeartbeatSchema.parse(body),
    schema: z.looseObject({}),
    cache: NO_STORE,
    timeoutMs: 4_000,
  });
}

export const PAGINATION_SCHEMA = paginationSchema;
