import { describe, expect, it } from 'vitest';
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  productJsonLd,
  websiteJsonLd,
} from '@/lib/seo/jsonld';
import { buildPageMetadata } from '@/lib/seo/metadata';
import type { ProductDetailView } from '@/features/catalog/types';

function product(overrides: Partial<ProductDetailView> = {}): ProductDetailView {
  return {
    id: 'prod_1',
    title: 'Aria pointed heel',
    slug: 'aria-pointed-heel',
    images: [{ url: '/images/products/heels-nude.jpg', alt: 'Aria pointed heel' }],
    priceFrom: '3200.00',
    inStock: true,
    brand: 'Tasnim Atelier',
    category: 'Heels',
    variants: [
      {
        stockItemId: 'si36',
        sku: 'ARIA-36',
        label: 'Aria 36',
        price: '3200.00',
        onSale: false,
        inStock: true,
        available: 3,
        attributes: [{ name: 'Size', value: '36' }],
      },
      {
        id: 'v38',
        stockItemId: 'si38',
        sku: 'ARIA-38',
        title: 'Aria 38',
        price: '3500.00',
        inStock: true,
        available: 1,
        attributes: [{ name: 'Size', value: '38' }],
      },
    ],
    attributes: [],
    specifications: [],
    relatedProducts: [],
    social: {},
    seo: {},
    ...overrides,
  } as ProductDetailView;
}

describe('productJsonLd', () => {
  it('emits an AggregateOffer when variant prices differ', () => {
    const data = productJsonLd(product());
    expect(data['@type']).toBe('Product');
    const offers = data.offers as Record<string, unknown>;
    expect(offers['@type']).toBe('AggregateOffer');
    expect(offers.lowPrice).toBe('3200.00');
    expect(offers.highPrice).toBe('3500.00');
    expect(offers.priceCurrency).toBe('BDT');
    expect(offers.availability).toBe('https://schema.org/InStock');
  });

  it('emits a single Offer when every variant costs the same', () => {
    const single = product({
      variants: [
        {
          stockItemId: 'si36',
          sku: 'ARIA-36',
          label: 'Aria 36',
          price: '3200.00',
          onSale: false,
          inStock: true,
          available: 3,
          attributes: [{ name: 'Size', value: '36' }],
        },
      ],
    });
    const offers = productJsonLd(single).offers as Record<string, unknown>;
    expect(offers['@type']).toBe('Offer');
    expect(offers.price).toBe('3200.00');
  });

  it('omits aggregateRating unless BMS reports real reviews', () => {
    expect(productJsonLd(product())).not.toHaveProperty('aggregateRating');
    const withReviews = productJsonLd(product(), {
      reviews: {
        averageRating: 4.6,
        reviewCount: 12,
        breakdown: { '5': 9, '4': 3, '3': 0, '2': 0, '1': 0 },
      },
    });
    const rating = withReviews.aggregateRating as Record<string, unknown>;
    expect(rating.ratingValue).toBe(4.6);
    expect(rating.reviewCount).toBe(12);
  });

  it('marks the offer out of stock when no variant is available', () => {
    const soldOut = product({
      variants: [
        {
          stockItemId: 'si36',
          sku: 'ARIA-36',
          label: 'Aria 36',
          price: '3200.00',
          onSale: false,
          inStock: false,
          available: 0,
          attributes: [{ name: 'Size', value: '36' }],
        },
      ],
    });
    const offers = productJsonLd(soldOut).offers as Record<string, unknown>;
    expect(offers.availability).toBe('https://schema.org/OutOfStock');
  });
});

describe('breadcrumbJsonLd', () => {
  it('numbers positions from one and links absolute URLs', () => {
    const data = breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Heels', path: '/products?category=heels' },
    ]);
    const items = data.itemListElement as Array<Record<string, unknown>>;
    expect(items[0]?.position).toBe(1);
    expect(items[1]?.position).toBe(2);
    expect(String(items[1]?.item)).toContain('/products?category=heels');
  });
});

describe('collectionPageJsonLd', () => {
  it('lists the rendered products with positions', () => {
    const data = collectionPageJsonLd({
      name: 'Bags',
      path: '/categories/bags',
      items: [
        { name: 'Noor structured tote', path: '/products/noor-structured-tote' },
        { name: 'Aria shoulder bag', path: '/products/aria-shoulder-bag' },
      ],
      numberOfItems: 12,
    });
    const mainEntity = data.mainEntity as Record<string, unknown>;
    expect(mainEntity['@type']).toBe('ItemList');
    expect(mainEntity.numberOfItems).toBe(12);
    const list = mainEntity.itemListElement as Array<Record<string, unknown>>;
    expect(list).toHaveLength(2);
    expect(list[1]?.position).toBe(2);
    expect(String(list[0]?.url)).toContain('/products/noor-structured-tote');
  });

  it('omits an empty ItemList', () => {
    const data = collectionPageJsonLd({ name: 'Bags', path: '/categories/bags', items: [] });
    expect(data.mainEntity).toBeUndefined();
    expect(data['@type']).toBe('CollectionPage');
  });
});

describe('websiteJsonLd', () => {
  it('declares a search action for the internal search page', () => {
    const data = websiteJsonLd('Tasnim');
    const action = data.potentialAction as Record<string, unknown>;
    expect(action['@type']).toBe('SearchAction');
    const target = action.target as Record<string, unknown>;
    expect(target['@type']).toBe('EntryPoint');
    expect(target.urlTemplate).toBe('http://localhost:3000/search?q={search_term_string}');
    expect(action['query-input']).toBe('required name=search_term_string');
  });
});

describe('buildPageMetadata', () => {
  it('sets a canonical URL, robots policy and social cards', () => {
    const metadata = buildPageMetadata({
      title: 'Privacy policy · Tasnim',
      path: '/privacy-policy',
      noindex: true,
      description: 'How we handle your data.',
    });
    expect(metadata.alternates?.canonical).toBe('http://localhost:3000/privacy-policy');
    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.openGraph?.title).toBe('Privacy policy · Tasnim');
    // A title that already carries the store name is emitted absolute, not templated twice.
    expect(metadata.title).toEqual({ absolute: 'Privacy policy · Tasnim' });
  });

  it('leaves ordinary titles for the layout template', () => {
    const metadata = buildPageMetadata({ title: 'Your bag', path: '/cart', noindex: true });
    expect(metadata.title).toBe('Your bag');
  });
});
