import Link from 'next/link';
import { cn } from '@/lib/utils/cn';
import type { BrandView, CatalogueFilters, CategoryView } from '@/features/catalog/types';

/**
 * Filter panel. Everything is a real link or a GET form so filtering works without
 * JavaScript, stays crawlable where it matters and never produces unsupported URLs.
 */

export function buildCatalogueHref(
  basePath: string,
  filters: CatalogueFilters,
  overrides: Partial<CatalogueFilters & { page: number }> = {},
): string {
  const merged = { ...filters, ...overrides };
  const search = new URLSearchParams();
  if (merged.q) search.set('q', merged.q);
  if (merged.category) search.set('category', merged.category);
  if (merged.brand) search.set('brand', merged.brand);
  if (merged.inStock) search.set('inStock', 'true');
  if (merged.minPrice) search.set('minPrice', merged.minPrice);
  if (merged.maxPrice) search.set('maxPrice', merged.maxPrice);
  if (merged.sort && merged.sort !== 'featured') search.set('sort', merged.sort);
  if (merged.page && merged.page > 1) search.set('page', String(merged.page));
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function FilterPanel({
  filters,
  categories,
  brands,
  basePath,
}: {
  filters: CatalogueFilters;
  categories: CategoryView[];
  brands: BrandView[];
  basePath: string;
}) {
  return (
    <div className="space-y-7">
      {categories.length > 0 ? (
        <section aria-labelledby="filter-category">
          <h3 id="filter-category" className="mb-2 font-sans text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink">
            Category
          </h3>
          <ul className="space-y-1">
            <li>
              <Link
                href={buildCatalogueHref(basePath, filters, { category: undefined, page: 1 })}
                className={cn(
                  'block rounded-[3px] py-1.5 text-[0.875rem] transition-colors hover:text-primary',
                  !filters.category ? 'font-medium text-primary' : 'text-ink-soft',
                )}
              >
                All categories
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={buildCatalogueHref(basePath, filters, { category: category.slug, page: 1 })}
                  aria-current={filters.category === category.slug ? 'true' : undefined}
                  className={cn(
                    'block rounded-[3px] py-1.5 text-[0.875rem] transition-colors hover:text-primary',
                    filters.category === category.slug ? 'font-medium text-primary' : 'text-ink-soft',
                  )}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {brands.length > 0 ? (
        <section aria-labelledby="filter-brand">
          <h3 id="filter-brand" className="mb-2 font-sans text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink">
            Brand
          </h3>
          <ul className="space-y-1">
            {brands.map((brand) => (
              <li key={brand.id}>
                <Link
                  href={buildCatalogueHref(basePath, filters, { brand: brand.slug, page: 1 })}
                  aria-current={filters.brand === brand.slug ? 'true' : undefined}
                  className={cn(
                    'block rounded-[3px] py-1.5 text-[0.875rem] transition-colors hover:text-primary',
                    filters.brand === brand.slug ? 'font-medium text-primary' : 'text-ink-soft',
                  )}
                >
                  {brand.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="filter-price">
        <h3 id="filter-price" className="mb-2 font-sans text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink">
          Price
        </h3>
        <form action={basePath} method="get" className="flex items-end gap-2">
          {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
          {filters.category ? <input type="hidden" name="category" value={filters.category} /> : null}
          {filters.brand ? <input type="hidden" name="brand" value={filters.brand} /> : null}
          {filters.inStock ? <input type="hidden" name="inStock" value="true" /> : null}
          {filters.sort !== 'featured' ? <input type="hidden" name="sort" value={filters.sort} /> : null}
          <label className="flex-1 text-[0.75rem] text-ink-soft">
            <span className="sr-only">Minimum price</span>
            <input
              type="number"
              name="minPrice"
              min={0}
              step="50"
              inputMode="numeric"
              defaultValue={filters.minPrice ?? ''}
              placeholder="Min"
              className="h-9 w-full rounded-[3px] border border-line-strong bg-surface px-2 text-[0.8125rem] text-ink focus:border-primary focus:outline-none"
            />
          </label>
          <span aria-hidden="true" className="pb-2 text-ink-soft">
            –
          </span>
          <label className="flex-1 text-[0.75rem] text-ink-soft">
            <span className="sr-only">Maximum price</span>
            <input
              type="number"
              name="maxPrice"
              min={0}
              step="50"
              inputMode="numeric"
              defaultValue={filters.maxPrice ?? ''}
              placeholder="Max"
              className="h-9 w-full rounded-[3px] border border-line-strong bg-surface px-2 text-[0.8125rem] text-ink focus:border-primary focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="h-9 shrink-0 rounded-[3px] border border-line-strong px-3 text-[0.8125rem] font-medium text-ink transition-colors hover:border-primary hover:text-primary"
          >
            Go
          </button>
        </form>
      </section>

      <section aria-labelledby="filter-stock">
        <h3 id="filter-stock" className="mb-2 font-sans text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink">
          Availability
        </h3>
        <Link
          href={buildCatalogueHref(basePath, filters, {
            inStock: filters.inStock ? undefined : true,
            page: 1,
          })}
          aria-pressed={Boolean(filters.inStock)}
          className="inline-flex items-center gap-2 text-[0.875rem] text-ink-soft transition-colors hover:text-primary"
        >
          <span
            aria-hidden="true"
            className={cn(
              'relative inline-flex h-5 w-9 items-center rounded-full border transition-colors',
              filters.inStock ? 'border-primary bg-primary' : 'border-line-strong bg-muted',
            )}
          >
            <span
              className={cn(
                'absolute h-3.5 w-3.5 rounded-full bg-white transition-transform',
                filters.inStock ? 'translate-x-[1.15rem]' : 'translate-x-[0.15rem]',
              )}
            />
          </span>
          In stock only
        </Link>
      </section>

      <Link
        href={basePath}
        className="inline-block text-[0.8125rem] font-medium text-primary underline-offset-4 hover:underline"
      >
        Clear all filters
      </Link>
    </div>
  );
}
