import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CatalogueSection } from '@/components/catalog/catalogue-section';
import { getBrands, getCatalogue, getCategories, parseFilters } from '@/features/catalog/service';
import { getSite } from '@/lib/site';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd, collectionPageJsonLd } from '@/lib/seo/jsonld';
import { JsonLdScript } from '@/components/seo/json-ld';

/**
 * Rendered per request.
 *
 * The canonical URL, Open Graph URLs and JSON-LD embedded in this page are absolute and
 * come from the **runtime** `SITE_URL`, so the HTML cannot be frozen at build time
 * (where the deployment's domain is not known). The BMS reads this page performs are
 * cached independently by the cache policy registry, so rendering here is cheap.
 */
export const dynamic = 'force-dynamic';

const RESERVED = new Set(['new', 'sale', 'all']);

async function findCategory(slug: string) {
  const categories = await getCategories();
  return categories.find((category) => category.slug === slug) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [site, category] = await Promise.all([getSite(), findCategory(slug)]);
  if (!category) {
    return buildPageMetadata({
      title: 'Category not found',
      path: `/categories/${slug}`,
      noindex: true,
      siteName: site.name,
    });
  }
  return buildPageMetadata({
    title: category.name,
    description:
      category.description ??
      `Shop ${category.name.toLowerCase()} at ${site.name} — delivered across Bangladesh with cash on delivery.`,
    path: `/categories/${category.slug}`,
    imageUrl: category.imageUrl,
    siteName: site.name,
    keywords: [category.name, `${category.name} Bangladesh`, `${site.name} ${category.name}`],
  });
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, rawParams] = await Promise.all([params, searchParams]);
  if (RESERVED.has(slug)) notFound();

  const category = await findCategory(slug);
  if (!category) notFound();

  const filters = { ...parseFilters(rawParams), category: category.slug };
  const [catalogue, categories, brands] = await Promise.all([
    getCatalogue(filters),
    getCategories(),
    getBrands(),
  ]);
  const listItems = catalogue.products.map((product) => ({
    name: product.title,
    path: `/products/${product.slug}`,
  }));

  return (
    <>
      <CatalogueSection
        filters={filters}
        catalogue={catalogue}
        categories={categories}
        brands={brands}
        basePath={`/categories/${category.slug}`}
        eyebrow="Collection"
        title={category.name}
        description={category.description}
        breadcrumbs={[
          { name: 'Categories', path: '/categories' },
          { name: category.name, path: `/categories/${category.slug}` },
        ]}
      />
      <JsonLdScript
        data={[
          collectionPageJsonLd({
            name: category.name,
            description: category.description,
            path: `/categories/${category.slug}`,
            items: listItems,
            numberOfItems: catalogue.pagination.total,
          }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Categories', path: '/categories' },
            { name: category.name, path: `/categories/${category.slug}` },
          ]),
        ]}
      />
    </>
  );
}
