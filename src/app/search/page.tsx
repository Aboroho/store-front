import type { Metadata } from 'next';
import Link from 'next/link';
import { CatalogueSection } from '@/components/catalog/catalogue-section';
import { getBrands, getCatalogue, getCategories, parseFilters } from '@/features/catalog/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Search result pages are never indexed and never cached. */
export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const query = parseFilters(params).q;
  const site = await getSite();
  return buildPageMetadata({
    title: query ? `Search: ${query}` : 'Search',
    description: query
      ? `Products matching “${query}” at ${site.name}.`
      : `Search shoes and bags at ${site.name}.`,
    path: '/search',
    noindex: true,
    siteName: site.name,
  });
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filters = parseFilters(params);

  if (!filters.q) {
    return (
      <div className="container-page pt-10 md:pt-16">
        <div className="mx-auto max-w-xl text-center">
          <p className="eyebrow mb-2">Search</p>
          <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.75rem]">
            What are you looking for?
          </h1>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
            Try a shape (“tote”, “sling bag”), a material (“leather”) or a style (“heels”).
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {['heels', 'tote', 'sling bag', 'flats', 'sandals'].map((term) => (
              <Link
                key={term}
                href={`/search?q=${encodeURIComponent(term)}`}
                className="rounded-full border border-line-strong px-4 py-2 text-[0.8125rem] text-ink transition-colors hover:border-primary hover:text-primary"
              >
                {term}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const [catalogue, categories, brands] = await Promise.all([
    getCatalogue(filters),
    getCategories(),
    getBrands(),
  ]);

  return (
    <CatalogueSection
      filters={filters}
      catalogue={catalogue}
      categories={categories}
      brands={brands}
      basePath="/search"
      eyebrow="Search"
      title={`Results for “${filters.q}”`}
      description="Search results are live and never cached."
      breadcrumbs={[{ name: 'Search', path: '/search' }]}
    />
  );
}
