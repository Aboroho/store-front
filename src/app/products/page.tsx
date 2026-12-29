import type { Metadata } from 'next';
import { CatalogueSection } from '@/components/catalog/catalogue-section';
import {
  getBrands,
  getCatalogue,
  getCategories,
  parseFilters,
} from '@/features/catalog/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd, collectionPageJsonLd } from '@/lib/seo/jsonld';
import { JsonLdScript } from '@/components/seo/json-ld';
import { getSite } from '@/lib/site';

/**
 * Rendered per request.
 *
 * The canonical URL, Open Graph URLs and JSON-LD embedded in this page are absolute and
 * come from the **runtime** `SITE_URL`, so the HTML cannot be frozen at build time
 * (where the deployment's domain is not known). The BMS reads this page performs are
 * cached independently by the cache policy registry, so rendering here is cheap.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const filters = parseFilters(params);
  const [site, categories] = await Promise.all([getSite(), getCategories()]);
  const activeCategory = categories.find((category) => category.slug === filters.category);

  if (filters.q) {
    return buildPageMetadata({
      title: `Search results for “${filters.q}”`,
      description: `Search results for “${filters.q}” at ${site.name}.`,
      path: `/products?q=${encodeURIComponent(filters.q)}`,
      noindex: true,
      siteName: site.name,
    });
  }

  const title = activeCategory ? `${activeCategory.name}` : 'All shoes & bags';
  const page = filters.page > 1 ? ` — page ${filters.page}` : '';
  const description =
    activeCategory?.description ??
    `Shop the full ${site.name} collection of women's shoes and bags, delivered across Bangladesh with cash on delivery.`;

  return buildPageMetadata({
    title: `${title}${page}`,
    description,
    path: filters.page > 1 ? `/products?page=${filters.page}` : '/products',
    siteName: site.name,
    keywords: activeCategory ? [activeCategory.name, `${activeCategory.name} Bangladesh`] : undefined,
  });
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const [site, categories, brands, catalogue] = await Promise.all([
    getSite(),
    getCategories(),
    getBrands(),
    getCatalogue(filters),
  ]);
  const activeCategory = categories.find((category) => category.slug === filters.category);
  // Structured data lists the products actually rendered on this page.
  const listItems = catalogue.products.map((product) => ({
    name: product.title,
    path: `/products/${product.slug}`,
  }));

  const heading = filters.q
    ? `Results for “${filters.q}”`
    : activeCategory
      ? activeCategory.name
      : 'All shoes & bags';

  return (
    <>
      <CatalogueSection
        filters={filters}
        catalogue={catalogue}
        categories={categories}
        brands={brands}
        basePath="/products"
        eyebrow={filters.q ? 'Search' : 'The collection'}
        title={heading}
        description={
          activeCategory?.description ??
          (filters.q
            ? undefined
            : `Shoes and bags chosen for ${site.name} — imported, considered and delivered nationwide.`)
        }
        breadcrumbs={[
          { name: 'Shop', path: '/products' },
          ...(activeCategory ? [{ name: activeCategory.name, path: `/categories/${activeCategory.slug}` }] : []),
        ]}
      />

      <JsonLdScript
        data={[
          collectionPageJsonLd({
            name: filters.q ? `Search results for ${filters.q}` : (activeCategory?.name ?? 'All products'),
            path: '/products',
            description: activeCategory?.description,
            items: listItems,
            numberOfItems: catalogue.pagination.total,
          }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/products' },
          ]),
        ]}
      />
    </>
  );
}
