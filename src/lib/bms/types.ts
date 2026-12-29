/**
 * API-level types shared between server and client code.
 *
 * These mirror the BMS contract (see `schemas/`). UI view models are declared in
 * `src/features/*​/types.ts` and produced by `src/lib/bms/mappers.ts`; components
 * should generally consume those instead of raw API types.
 */
export type {
  BmsErrorEnvelope,
  Pagination,
} from './schemas/common';
export type { SiteConfig, TrackingConfig, CmsPage, Banner, LocationIndex } from './schemas/site';
export type {
  Brand,
  Category,
  ProductDetail,
  ProductImage,
  ProductListItem,
  ProductVariant,
  ProductListResponse,
  Review,
  ReviewSummary,
  ReviewsResponse,
  SearchSuggestion,
  VariantAttribute,
} from './schemas/catalog';
export type {
  AvailabilityItem,
  Cart,
  CartLineInput,
  CartQuoteLine,
  Coupon,
  Customer,
  CustomerAddress,
  CustomerSession,
  Order,
  OrderLine,
  OrderTracking,
  Quote,
  ShippingMethods,
  ShippingQuote,
  Wishlist,
} from './schemas/commerce';
export type { OrderCreateRequest, QuoteRequest, TrackingEventInput } from './schemas/requests';
