import { describe, expect, it } from 'vitest';
import { buildCatalogueHref } from '@/components/catalog/filter-panel';
import type { CatalogueFilters } from '@/features/catalog/types';

const base: CatalogueFilters = { sort: 'featured', page: 1 };

describe('buildCatalogueHref', () => {
  it('returns the bare path when nothing is filtered', () => {
    expect(buildCatalogueHref('/products', base)).toBe('/products');
  });

  it('omits default sort and page 1 from the query', () => {
    expect(buildCatalogueHref('/products', { ...base, page: 1, sort: 'featured' })).toBe('/products');
  });

  it('serialises every supported filter', () => {
    const href = buildCatalogueHref('/products', {
      q: 'heel',
      category: 'heels',
      brand: 'tasnim-atelier',
      inStock: true,
      minPrice: '1000',
      maxPrice: '5000',
      sort: 'price_asc',
      page: 3,
    });
    expect(href).toBe(
      '/products?q=heel&category=heels&brand=tasnim-atelier&inStock=true&minPrice=1000&maxPrice=5000&sort=price_asc&page=3',
    );
  });

  it('applies overrides and drops cleared filters', () => {
    const href = buildCatalogueHref(
      '/products',
      { ...base, category: 'heels', page: 2 },
      { category: undefined, page: 1 },
    );
    expect(href).toBe('/products');
  });

  it('keeps the base path of a category page', () => {
    expect(buildCatalogueHref('/categories/bags', base, { inStock: true })).toBe(
      '/categories/bags?inStock=true',
    );
  });

  it('encodes search terms safely', () => {
    expect(buildCatalogueHref('/products', { ...base, q: 'black & gold' })).toBe(
      '/products?q=black+%26+gold',
    );
  });
});
