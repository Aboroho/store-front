import type { Metadata } from 'next';
import { CatalogueSection } from '@/components/catalog/catalogue-section';
import { parseFilters } from '@/features/catalog/service';
import { getCategories } from '@/features/catalog/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd, collectionPageJsonLd } from '@/lib/seo/jsonld';
import { JsonLdScript } from '@/components/seo/json-ld';
import { getSite } from '@/lib/site';

export const revalidate = 120;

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
  const [site, categories] = await Promise.all([getSite(), getCategories()]);
  const activeCategory = categories.find((category) => category.slug === filters.category);

  const heading = filters.q
    ? `Results for “${filters.q}”`
    : activeCategory
      ? activeCategory.name
      : 'All shoes & bags';

  return (
    <>
      <CatalogueSection
        filters={filters}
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
            items: [],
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
