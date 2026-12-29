import { compareMoney, discountPercent, formatMoney } from '@/lib/utils/money';
import type {
  Banner,
  Cart,
  Category,
  Order,
  OrderTracking,
  ProductDetail,
  ProductListItem,
  ProductVariant,
  Quote,
  Review,
  ReviewsResponse,
  Wishlist,
} from './types';
import type {
  CategoryView,
  ProductAttributeGroup,
  ProductCardView,
  ProductDetailView,
  VariantView,
} from '@/features/catalog/types';
import type { CartTotalsView, CartView } from '@/features/cart/types';
import type { CourierTrackingView, OrderLineView, OrderTrackView } from '@/features/orders/types';
import type { ReviewSummaryView, ReviewView } from '@/features/reviews/types';
import type { WishlistItemView } from '@/features/wishlist/types';
import type { CmsPage } from './types';
import type { BannerView, CmsPageView } from '@/features/content/types';

/**
 * API → view-model mappers.
 *
 * All presentation decisions (labels, fallbacks, derived badges) live here so that
 * components never reach into raw BMS payloads.
 */

const FALLBACK_IMAGE = '/images/product-placeholder.svg';

function compareAtFor(variant: ProductVariant): string | undefined {
  const candidates = [variant.listPrice, variant.sellingPrice, variant.discountPrice].filter(
    (value): value is string => Boolean(value),
  );
  const higher = candidates
    .filter((value) => compareMoney(value, variant.price) > 0)
    .sort((a, b) => compareMoney(b, a));
  return higher[0];
}

export function mapVariant(variant: ProductVariant, index: number): VariantView {
  const attributes =
    variant.attributes && variant.attributes.length > 0
      ? variant.attributes.map((attribute) => ({
          name: attribute.attribute,
          value: attribute.value,
        }))
      : [
          {
            name: 'Option',
            value: variant.variant ?? variant.title ?? `Option ${index + 1}`,
          },
        ];

  return {
    stockItemId: variant.id,
    sku: variant.sku ?? undefined,
    label: variant.variant ?? variant.title ?? `Option ${index + 1}`,
    price: variant.price,
    compareAtPrice: compareAtFor(variant),
    onSale: variant.onSale ?? Boolean(compareAtFor(variant)),
    available: Math.max(0, variant.available ?? 0),
    inStock: variant.inStock ?? (variant.available ?? 0) > 0,
    imageUrl: variant.imageUrl ?? undefined,
    attributes,
  };
}

export function buildAttributeGroups(variants: VariantView[]): ProductAttributeGroup[] {
  const groups = new Map<string, Map<string, boolean>>();
  for (const variant of variants) {
    for (const attribute of variant.attributes) {
      const values = groups.get(attribute.name) ?? new Map<string, boolean>();
      values.set(attribute.value, (values.get(attribute.value) ?? false) || variant.inStock);
      groups.set(attribute.name, values);
    }
  }
  return Array.from(groups.entries()).map(([name, values]) => ({
    name,
    values: Array.from(values.entries()).map(([value, available]) => ({ value, available })),
  }));
}

function cheapestVariant(variants: VariantView[]): VariantView | undefined {
  const pool = variants.filter((variant) => variant.inStock);
  const candidates = pool.length > 0 ? pool : variants;
  return [...candidates].sort((a, b) => compareMoney(a.price, b.price))[0];
}

export function mapProductCard(product: ProductListItem): ProductCardView {
  const variants = (product.variants ?? []).map(mapVariant);
  const cheapest = cheapestVariant(variants);
  const priceFrom = product.priceFrom ?? cheapest?.price;
  const compareAt = cheapest?.compareAtPrice;
  const inStock = product.inStock ?? variants.some((variant) => variant.inStock);
  const imageUrl = product.imageUrl ?? cheapest?.imageUrl ?? FALLBACK_IMAGE;

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    category: product.category ?? undefined,
    brand: product.brand ?? undefined,
    imageUrl,
    imageAlt: product.title,
    priceFrom,
    compareAtPrice: compareAt,
    discountPercent: discountPercent(priceFrom, compareAt) ?? undefined,
    inStock,
    featured: product.featured ?? false,
    requiresVariantSelection: variants.length > 1,
    variantCount: variants.length,
  };
}

export function mapProductDetail(product: ProductDetail): ProductDetailView {
  const variants = product.variants.map(mapVariant);
  const groups = buildAttributeGroups(variants);
  const card = mapProductCard({
    id: product.id,
    title: product.title,
    slug: product.slug,
    category: product.category ?? undefined,
    brand: product.brand ?? undefined,
    featured: product.featured ?? undefined,
    imageUrl: product.imageUrl ?? undefined,
    priceFrom: undefined,
    inStock: variants.some((variant) => variant.inStock),
    variants: product.variants,
  });

  const images = (product.images ?? [])
    .map((image, index) => ({
      url: image.url,
      alt: image.alt?.trim() || `${product.title} — image ${index + 1}`,
      position: image.position ?? index,
    }))
    .sort((a, b) => a.position - b.position);

  if (images.length === 0) {
    const fallback = product.imageUrl ?? variants.find((variant) => variant.imageUrl)?.imageUrl;
    if (fallback) images.push({ url: fallback, alt: product.title, position: 0 });
  }

  return {
    ...card,
    shortDescription:
      product.shortDescription ?? stripHtml(product.descriptionHtml ?? product.shortDescriptionHtml),
    descriptionHtml: product.descriptionHtml ?? product.description ?? undefined,
    images,
    specifications: (product.specifications ?? []).map((specification) => ({
      label: specification.label,
      value: specification.value,
    })),
    variants,
    attributeGroups: groups,
    sizeGuide: mapSizeGuide(product.sizeGuide),
    seo: {
      title: product.seo?.title ?? undefined,
      description: product.seo?.description ?? undefined,
      canonicalUrl: product.seo?.canonicalUrl ?? undefined,
    },
    social: {
      title: product.social?.title ?? undefined,
      description: product.social?.description ?? undefined,
      imageUrl: product.social?.imageUrl ?? undefined,
    },
    tags: (product.tags ?? []).filter((tag): tag is string => typeof tag === 'string'),
  };
}

/**
 * Size chart view. Returns `undefined` unless BMS published a usable table, so the
 * product page never shows an empty "size guide" affordance.
 */
export function mapSizeGuide(
  guide: ProductDetail['sizeGuide'],
): ProductDetailView['sizeGuide'] {
  if (!guide?.chart) return undefined;
  const columns = guide.chart.columns.filter((column) => column.trim().length > 0);
  const rows = guide.chart.rows.filter((row) => row.length === columns.length && row.length > 0);
  if (columns.length === 0 || rows.length === 0) return undefined;
  return {
    title: guide.title?.trim() || undefined,
    notes: guide.notes?.trim() || undefined,
    categoryName: guide.categoryName?.trim() || undefined,
    columns,
    rows,
  };
}

export function mapCategory(category: Category): CategoryView {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? undefined,
    imageUrl: category.imageUrl ?? undefined,
    productCount: category.productCount ?? undefined,
  };
}

export function mapBanner(banner: Banner): BannerView {
  return {
    id: banner.id,
    title: banner.title ?? undefined,
    description: banner.description ?? undefined,
    imageUrl: banner.imageUrl,
    mobileImageUrl: banner.mobileImageUrl ?? undefined,
    altText: banner.altText?.trim() || banner.title || 'Tasnim',
    ctaText: banner.ctaText ?? undefined,
    ctaUrl: banner.ctaUrl ?? undefined,
    placement: banner.placement,
  };
}

export function mapCmsPage(page: CmsPage): CmsPageView {
  return {
    slug: page.slug,
    title: page.title,
    contentHtml: page.content ?? undefined,
    seoTitle: page.seoTitle ?? undefined,
    seoDescription: page.seoDescription ?? undefined,
    updatedAt: page.updatedAt ?? undefined,
  };
}

/** Presentation metadata captured when the item was added (never prices or stock). */
export interface CartLineMeta {
  title: string;
  variant?: string;
  imageUrl?: string;
  productSlug?: string;
  sku?: string;
}

export type CartLineMetaMap = Record<string, CartLineMeta>;

export function mapCart(
  cart: Cart,
  meta: CartLineMetaMap,
  quoteOverride?: Quote | null,
): CartView {
  // `cart.quote` is a subset of the quote contract; when a fuller quote is available
  // (from /cart/quote) it takes precedence.
  const quote: Quote | null = quoteOverride ?? (cart.quote as Quote | null) ?? null;
  const quoteLines = new Map(
    (quote?.items ?? []).map((item) => [item.stockItemId, item] as const),
  );

  const lines = cart.items.map((item) => {
    const quoteLine = quoteLines.get(item.stockItemId);
    const context = meta[item.stockItemId];
    return {
      stockItemId: item.stockItemId,
      quantity: item.quantity,
      title: quoteLine?.title ?? context?.title ?? 'Item',
      variant: quoteLine?.variant ?? context?.variant,
      sku: quoteLine?.sku ?? context?.sku,
      imageUrl: quoteLine?.imageUrl ?? context?.imageUrl,
      productSlug: context?.productSlug,
      unitPrice: quoteLine?.unitPrice ?? undefined,
      lineTotal: quoteLine?.lineTotal ?? undefined,
      available: quoteLine?.available ?? undefined,
      sufficient: quoteLine?.sufficient ?? true,
    };
  });

  const totals: CartTotalsView = {
    currency: quote?.currency ?? 'BDT',
    subtotal: quote?.subtotal ?? undefined,
    discount: quote?.discount ?? undefined,
    deliveryCharge: quote?.deliveryCharge ?? undefined,
    total: quote?.total ?? undefined,
    couponCode: cart.couponCode ?? quote?.coupon?.code ?? undefined,
    couponValid: quote?.coupon?.valid ?? undefined,
    couponMessage: quote?.coupon?.message ?? undefined,
  };

  return {
    cartId: cart.id,
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    totals,
    expiresAt: cart.expiresAt ?? undefined,
    hasUnavailableItems: lines.some((line) => !line.sufficient),
  };
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  PRE_ORDER: 'Processing',
  PENDING: 'Pending confirmation',
  PROCESSING: 'Order processing',
  CONFIRMED: 'Confirmed',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
  REFUNDED: 'Refunded',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNPAID: 'Cash due on delivery',
  PAID: 'Paid',
  PARTIAL: 'Partially paid',
  REFUNDED: 'Refunded',
  FAILED: 'Payment failed',
};

export function customerStatusLabel(status?: string | null, statusLabel?: string | null): string {
  if (statusLabel && statusLabel.trim()) return statusLabel;
  if (!status) return 'Processing';
  const mapped = ORDER_STATUS_LABELS[status.toUpperCase()];
  if (mapped) return mapped;
  // Never surface raw internal identifiers verbatim.
  return status
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function paymentStatusLabel(status?: string | null): string {
  if (!status) return 'Cash due on delivery';
  return PAYMENT_STATUS_LABELS[status.toUpperCase()] ?? 'Cash due on delivery';
}

export function paymentMethodLabel(method?: string | null): string {
  return method?.toUpperCase() === 'COD' || !method ? 'Cash on Delivery' : 'Cash on Delivery';
}

function mapOrderLines(order: Order | OrderTracking): OrderLineView[] {
  return (order.items ?? []).map((line) => ({
    title: line.title,
    variant: line.variant ?? undefined,
    sku: line.sku ?? undefined,
    quantity: line.quantity,
    unitPrice: line.unitPrice ?? undefined,
    lineTotal: line.lineTotal ?? undefined,
    statusLabel: line.statusLabel ?? customerStatusLabel(line.status),
  }));
}

export function mapOrderTracking(order: OrderTracking): OrderTrackView {
  const tracking = order.tracking;
  const courier: CourierTrackingView | undefined = tracking
    ? {
        provider: tracking.provider ?? undefined,
        trackingCode: tracking.trackingCode ?? undefined,
        trackingUrl: safeUrl(tracking.trackingUrl),
        status: tracking.status ?? undefined,
        submittedAt: tracking.submittedAt ?? undefined,
      }
    : undefined;

  return {
    id: order.id,
    code: order.code,
    statusLabel: customerStatusLabel(order.status, order.statusLabel),
    courierStatusLabel: order.courierStatus
      ? customerStatusLabel(order.courierStatus)
      : courier?.status
        ? customerStatusLabel(courier.status)
        : undefined,
    paymentMethodLabel: paymentMethodLabel(order.paymentMethod),
    paymentStatusLabel: paymentStatusLabel(order.paymentStatus),
    createdAt: order.createdAt ?? undefined,
    updatedAt: order.updatedAt ?? undefined,
    subtotal: order.subtotal ?? undefined,
    discount: order.discount ?? undefined,
    deliveryCharge: order.deliveryCharge ?? undefined,
    customerCollectable: order.customerCollectable ?? order.total ?? undefined,
    currency: order.currency ?? 'BDT',
    lines: mapOrderLines(order),
    tracking: courier,
    timeline: (order.timeline ?? []).map((entry) => ({
      status: entry.status,
      label: customerStatusLabel(entry.status, entry.label),
      scope: entry.scope ?? undefined,
      at: entry.at ?? undefined,
    })),
    deliveryAddress: order.deliveryAddress ?? undefined,
    deliveryDistrict: order.deliveryDistrict ?? undefined,
    deliveryUpazila: order.deliveryUpazila ?? undefined,
    customerName: order.customerName ?? undefined,
    customerPhone: order.customerPhone ?? undefined,
  };
}

function safeUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function mapReview(review: Review): ReviewView {
  return {
    id: review.id,
    rating: review.rating,
    title: review.title ?? undefined,
    body: review.body,
    authorName: review.authorName?.trim() || 'Tasnim customer',
    verifiedPurchase: review.verifiedPurchase === true,
    createdAt: review.createdAt,
  };
}

export function mapReviewSummary(payload: ReviewsResponse): ReviewSummaryView {
  const breakdown = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  for (const key of Object.keys(breakdown) as Array<keyof typeof breakdown>) {
    breakdown[key] = Number(payload.summary?.breakdown?.[key] ?? 0);
  }
  return {
    averageRating: payload.summary?.averageRating ?? undefined,
    reviewCount: payload.summary?.reviewCount ?? payload.reviews.length,
    breakdown,
  };
}

export function mapWishlist(wishlist: Wishlist | null): WishlistItemView[] {
  if (!wishlist) return [];
  return wishlist.wishlist.items.map((item) => ({
    productId: item.productId,
    title: item.title ?? 'Saved product',
    slug: item.slug ?? undefined,
    imageUrl: item.imageUrl ?? undefined,
    priceFrom: item.priceFrom ?? undefined,
    inStock: item.inStock ?? undefined,
    addedAt: item.addedAt ?? undefined,
  }));
}

export function stripHtml(html?: string | null): string | undefined {
  if (!html) return undefined;
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return text || undefined;
}

export { formatMoney };
