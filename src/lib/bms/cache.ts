/**
 * Cache policy registry for BMS reads.
 *
 * Every BMS read is routed through a policy declared here so that caching stays a
 * deliberate, reviewable decision (see docs/api/bms-caching.md). Anything private
 * (cart, customer, wishlist, order tracking) and anything personal (free-text
 * search) is explicitly `noStore`.
 */

export interface CachePolicy {
  /** Seconds before Next.js revalidates the cached response. */
  revalidate: number;
  /** Cache tags, used for on-demand invalidation after writes. */
  tags: string[];
}

export type CacheSetting = CachePolicy | { noStore: true };

export const CACHE_TAGS = {
  site: 'bms:site',
  locations: 'bms:locations',
  categories: 'bms:categories',
  brands: 'bms:brands',
  products: 'bms:products',
  product: (slug: string) => `bms:product:${slug}`,
  banners: 'bms:banners',
  pages: 'bms:pages',
  page: (slug: string) => `bms:page:${slug}`,
  shipping: 'bms:shipping',
  coupons: 'bms:coupons',
  reviews: (productId: string) => `bms:reviews:${productId}`,
} as const;

export const CACHE_POLICIES = {
  site: { revalidate: 300, tags: [CACHE_TAGS.site] },
  locations: { revalidate: 86_400, tags: [CACHE_TAGS.locations] },
  categories: { revalidate: 600, tags: [CACHE_TAGS.categories] },
  brands: { revalidate: 600, tags: [CACHE_TAGS.brands] },
  productList: { revalidate: 60, tags: [CACHE_TAGS.products] },
  productDetail: (slug: string): CachePolicy => ({
    revalidate: 120,
    tags: [CACHE_TAGS.product(slug), CACHE_TAGS.products],
  }),
  banners: { revalidate: 120, tags: [CACHE_TAGS.banners] },
  pages: { revalidate: 600, tags: [CACHE_TAGS.pages] },
  page: (slug: string): CachePolicy => ({
    revalidate: 600,
    tags: [CACHE_TAGS.page(slug), CACHE_TAGS.pages],
  }),
  shippingMethods: { revalidate: 600, tags: [CACHE_TAGS.shipping] },
  coupons: { revalidate: 300, tags: [CACHE_TAGS.coupons] },
  reviews: (productId: string): CachePolicy => ({
    revalidate: 60,
    tags: [CACHE_TAGS.reviews(productId)],
  }),
  paymentMethods: { revalidate: 300, tags: [CACHE_TAGS.site] },
  trackingConfig: { revalidate: 900, tags: [CACHE_TAGS.site] },
} as const satisfies Record<string, CacheSetting | ((arg: string) => CachePolicy)>;

export const NO_STORE: CacheSetting = { noStore: true };
