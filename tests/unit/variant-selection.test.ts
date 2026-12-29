import { describe, expect, it } from 'vitest';
import {
  defaultSelection,
  findVariant,
  isValueAvailable,
  selectionKey,
} from '@/features/catalog/variant-selection';
import type { ProductAttributeGroup, VariantView } from '@/features/catalog/types';

function variant(
  id: string,
  attributes: Record<string, string>,
  overrides: Partial<VariantView> = {},
): VariantView {
  return {
    stockItemId: id,
    sku: id.toUpperCase(),
    label: id,
    price: '3200.00',
    onSale: false,
    inStock: true,
    available: 2,
    attributes: Object.entries(attributes).map(([name, value]) => ({ name, value })),
    ...overrides,
  };
}

const variants = [
  variant('36-nude', { Size: '36', Colour: 'Nude' }),
  variant('37-nude', { Size: '37', Colour: 'Nude' }),
  variant('37-black', { Size: '37', Colour: 'Black' }, { available: 0, inStock: false }),
];

describe('findVariant', () => {
  it('matches the full selection', () => {
    expect(findVariant(variants, { Size: '37', Colour: 'Nude' })?.stockItemId).toBe('37-nude');
  });

  it('returns undefined for an unavailable combination', () => {
    expect(findVariant(variants, { Size: '38', Colour: 'Nude' })).toBeUndefined();
  });
});

describe('isValueAvailable', () => {
  it('marks sold-out values unavailable', () => {
    expect(isValueAvailable(variants, { Size: '37' }, 'Colour', 'Black')).toBe(false);
  });

  it('respects the other selected groups', () => {
    expect(isValueAvailable(variants, { Colour: 'Nude' }, 'Size', '36')).toBe(true);
  });

  it('reports a value that no in-stock variant carries as unavailable', () => {
    expect(isValueAvailable(variants, {}, 'Colour', 'Tan')).toBe(false);
  });
});

describe('defaultSelection', () => {
  const groups: ProductAttributeGroup[] = [
    { name: 'Size', values: [{ value: '36', available: true }, { value: '37', available: true }] },
    {
      name: 'Colour',
      values: [
        { value: 'Nude', available: true },
        { value: 'Black', available: false },
      ],
    },
  ];

  it('prefers an in-stock variant', () => {
    expect(defaultSelection(variants, groups)).toEqual({ Size: '36', Colour: 'Nude' });
  });

  it('falls back to the first variant when everything is sold out', () => {
    const soldOut = variants.map((entry) => ({ ...entry, inStock: false, available: 0 }));
    expect(defaultSelection(soldOut, groups).Size).toBe('36');
  });

  it('fills in a declared group that the variant does not carry', () => {
    const single = [variant('one', { Size: '36' })];
    expect(defaultSelection(single, groups)).toEqual({ Size: '36', Colour: 'Nude' });
  });
});

describe('selectionKey', () => {
  it('is order independent', () => {
    expect(selectionKey({ Size: '37', Colour: 'Nude' })).toBe(
      selectionKey({ Colour: 'Nude', Size: '37' }),
    );
  });
});
