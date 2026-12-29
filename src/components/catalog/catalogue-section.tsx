import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ProductGrid, ProductGridEmpty } from './product-grid';
import { Pagination } from './pagination';
import { FilterSheet, SortSelect } from './filters';
import { FilterPanel, buildCatalogueHref } from './filter-panel';
import type {
  BrandView,
  CatalogueFilters,
  CataloguePage,
  CategoryView,
} from '@/features/catalog/types';

/**
 * Presentational catalogue shell. The page owns the BMS reads so the same response can
 * also feed structured data (a non-empty `ItemList`) without a second fetch.
 */
export function CatalogueSection({
  filters,
  basePath,
  eyebrow,
  title,
  description,
  breadcrumbs,
  catalogue,
  categories,
  brands,
}: {
  filters: CatalogueFilters;
  basePath: string;
  eyebrow?: string;
  title: string;
  description?: string;
  breadcrumbs?: Array<{ name: string; path: string }>;
  catalogue: CataloguePage;
  categories: CategoryView[];
  brands: BrandView[];
}) {

  const activeCount = [
    filters.category,
    filters.brand,
    filters.inStock ? 'in-stock' : undefined,
    filters.minPrice,
    filters.maxPrice,
  ].filter(Boolean).length;

  const params: Record<string, string | undefined> = {
    q: filters.q,
    category: filters.category,
    brand: filters.brand,
    inStock: filters.inStock ? 'true' : undefined,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    sort: filters.sort !== 'featured' ? filters.sort : undefined,
  };

  return (
    <div className="container-page pt-6 md:pt-10">
      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex flex-wrap items-center gap-1 text-[0.75rem] text-ink-soft">
            <li>
              <Link href="/" className="hover:text-primary">
                Home
              </Link>
            </li>
            {breadcrumbs.map((crumb, index) => (
              <li key={crumb.path} className="flex items-center gap-1">
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                {index === breadcrumbs.length - 1 ? (
                  <span aria-current="page" className="text-ink">
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={crumb.path} className="hover:text-primary">
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      <header className="mb-5 md:mb-7">
        {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
        <h1 className="font-display text-[1.875rem] leading-tight text-ink md:text-[2.5rem]">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-[0.875rem] leading-relaxed text-ink-soft">{description}</p>
        ) : null}
      </header>

      <div className="lg:grid lg:grid-cols-[13.5rem_1fr] lg:gap-10">
        <aside className="hidden lg:block" aria-label="Filters">
          <FilterPanel filters={filters} categories={categories} brands={brands} basePath={basePath} />
        </aside>

        <div>
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3">
            <p className="text-[0.8125rem] text-ink-soft" aria-live="polite">
              {catalogue.pagination.total === 0
                ? 'No products'
                : `${catalogue.pagination.total} ${
                    catalogue.pagination.total === 1 ? 'product' : 'products'
                  }`}
              {catalogue.pagination.totalPages > 1
                ? ` · page ${catalogue.pagination.page} of ${catalogue.pagination.totalPages}`
                : ''}
            </p>
            <div className="flex items-center gap-2">
              <FilterSheet filters={filters} activeCount={activeCount}>
                <FilterPanel
                  filters={filters}
                  categories={categories}
                  brands={brands}
                  basePath={basePath}
                />
              </FilterSheet>
              <SortSelect value={filters.sort} basePath={basePath} params={params} />
            </div>
          </div>

          {catalogue.products.length === 0 ? (
            <ProductGridEmpty
              title="No products match those filters"
              description="Try removing a filter, widening the price range, or searching for something else."
            />
          ) : (
            <>
              <ProductGrid
                products={catalogue.products}
                priorityCount={4}
                prefetchCount={4}
                columns={catalogue.products.length > 6 ? '4' : '3'}
              />
              <Pagination
                page={catalogue.pagination.page}
                totalPages={catalogue.pagination.totalPages}
                buildHref={(page) => buildCatalogueHref(basePath, filters, { page })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
