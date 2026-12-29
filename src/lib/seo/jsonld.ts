import type { ProductDetailView } from '@/features/catalog/types';
import type { ReviewSummaryView } from '@/features/reviews/types';
import { absoluteUrl, siteUrl } from './metadata';
import { BRAND } from '@/config/brand';

/**
 * JSON-LD builders.
 *
 * Only real data is emitted: ratings and reviews appear only when BMS returns approved
 * reviews, availability reflects the live BMS value and prices are the effective BMS
 * price (never a computed one).
 */

type JsonLd = Record<string, unknown>;

export function organizationJsonLd(input: {
  name: string;
  url?: string;
  logoUrl?: string;
  email?: string;
  phone?: string;
}): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: input.name,
    url: input.url ?? siteUrl(),
    ...(input.logoUrl ? { logo: absoluteUrl(input.logoUrl) } : {}),
    ...(input.email || input.phone
      ? {
          contactPoint: [
            {
              '@type': 'ContactPoint',
              contactType: 'customer support',
              ...(input.email ? { email: input.email } : {}),
              ...(input.phone ? { telephone: input.phone } : {}),
              areaServed: 'BD',
              availableLanguage: ['en', 'bn'],
            },
          ],
        }
      : {}),
    address: { '@type': 'PostalAddress', addressCountry: 'BD' },
  };
}

export function websiteJsonLd(name: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name,
    url: siteUrl(),
    inLanguage: 'en-BD',
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${siteUrl()}/search?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function productJsonLd(
  product: ProductDetailView,
  options: { reviews?: ReviewSummaryView } = {},
): JsonLd {
  const url = absoluteUrl(`/products/${product.slug}`);
  const images = product.images.map((image) => absoluteUrl(image.url));
  const variants = product.variants;
  const prices = variants.map((variant) => Number(variant.price)).filter((price) => Number.isFinite(price));
  const lowPrice = prices.length > 0 ? Math.min(...prices).toFixed(2) : undefined;
  const highPrice = prices.length > 0 ? Math.max(...prices).toFixed(2) : undefined;
  const anyInStock = variants.some((variant) => variant.inStock);

  const offers =
    variants.length > 1 && lowPrice && highPrice && lowPrice !== highPrice
      ? {
          '@type': 'AggregateOffer',
          priceCurrency: BRAND.currency,
          lowPrice,
          highPrice,
          offerCount: variants.length,
          availability: anyInStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          url,
          seller: { '@type': 'Organization', name: BRAND.name },
        }
      : {
          '@type': 'Offer',
          priceCurrency: BRAND.currency,
          price: lowPrice,
          availability: anyInStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          url,
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: BRAND.name },
        };

  const summary = options.reviews;
  const hasReviews = Boolean(summary && summary.reviewCount > 0 && summary.averageRating);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description:
      product.shortDescription ??
      product.seo.description ??
      `${product.title} — ${BRAND.name}`,
    image: images,
    sku: variants[0]?.sku,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : { '@type': 'Brand', name: BRAND.name },
    category: product.category,
    url,
    ...(hasReviews
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: summary?.averageRating,
            reviewCount: summary?.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    offers,
  };
}

/**
 * Collection structured data.
 *
 * An `ItemList` is only emitted when the page actually rendered products: an empty
 * `itemListElement` array is invalid structured data and Search Console reports it.
 */
export function collectionPageJsonLd(input: {
  name: string;
  description?: string;
  path: string;
  items: Array<{ name: string; path: string }>;
  numberOfItems?: number;
}): JsonLd {
  const page: JsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
  };

  if (input.items.length === 0) return page;

  page.mainEntity = {
    '@type': 'ItemList',
    numberOfItems: input.numberOfItems ?? input.items.length,
    itemListElement: input.items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
    })),
  };
  return page;
}

export function webPageJsonLd(input: { name: string; description?: string; path: string }): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    isPartOf: { '@type': 'WebSite', name: BRAND.name, url: siteUrl() },
  };
}
