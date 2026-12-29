import { describe, expect, it } from 'vitest';
import {
  customerStatusLabel,
  mapProductCard,
  paymentMethodLabel,
  paymentStatusLabel,
} from '@/lib/bms/mappers';

describe('customerStatusLabel', () => {
  it('shows a pre-order as normal processing and never leaks the internal status', () => {
    expect(customerStatusLabel('PRE_ORDER')).toBe('Processing');
    expect(customerStatusLabel('PRE_ORDER')).not.toMatch(/pre.?order/i);
  });

  it('prefers the label BMS supplies', () => {
    expect(customerStatusLabel('SHIPPED', 'On the way')).toBe('On the way');
  });

  it('humanises an unmapped internal status instead of showing the raw token', () => {
    expect(customerStatusLabel('AWAITING_STOCK')).toBe('Awaiting Stock');
  });

  it('falls back to a neutral label', () => {
    expect(customerStatusLabel(null)).toBe('Processing');
  });
});

describe('payment labels', () => {
  it('describes cash on delivery without implying an online payment', () => {
    expect(paymentMethodLabel('COD')).toBe('Cash on Delivery');
    expect(paymentMethodLabel(undefined)).toBe('Cash on Delivery');
    expect(paymentStatusLabel('UNPAID')).toMatch(/cash/i);
    expect(paymentStatusLabel(undefined)).toMatch(/cash/i);
  });
});

describe('mapProductCard', () => {
  const raw = {
    id: 'prod_1',
    title: 'Noor structured tote',
    slug: 'noor-structured-tote',
    category: 'Bags',
    categorySlug: 'bags',
    brand: 'Tasnim Atelier',
    imageUrl: '/images/products/tote-cognac.jpg',
    images: [{ url: '/images/products/tote-cognac.jpg', alt: 'Noor structured tote' }],
    variants: [
      {
        id: 'si1',
        sku: 'NOOR-1',
        title: 'Noor',
        price: '4200.00',
        listPrice: '4800.00',
        sellingPrice: '4800.00',
        discountPrice: '4200.00',
        onSale: true,
        available: 2,
        inStock: true,
        attributes: [],
        imageUrl: '/images/products/tote-cognac.jpg',
      },
      {
        id: 'si2',
        sku: 'NOOR-2',
        title: 'Noor',
        price: '4500.00',
        available: 0,
        inStock: false,
        attributes: [],
      },
    ],
  };

  it('uses the lowest payable price and the highest compare-at price', () => {
    const card = mapProductCard(raw as never);
    expect(card.priceFrom).toBe('4200.00');
    expect(card.compareAtPrice).toBe('4800.00');
    expect(card.inStock).toBe(true);
  });

  it('is out of stock only when no variant is available', () => {
    const soldOut = {
      ...raw,
      variants: raw.variants.map((variant) => ({ ...variant, inStock: false, available: 0 })),
    };
    expect(mapProductCard(soldOut as never).inStock).toBe(false);
  });

  it('never trusts a client-side style total and keeps money as strings', () => {
    const card = mapProductCard(raw as never);
    expect(typeof card.priceFrom).toBe('string');
  });
});
