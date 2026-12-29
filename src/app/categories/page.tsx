import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getCategories } from '@/features/catalog/service';
import { getSite } from '@/lib/site';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd, collectionPageJsonLd } from '@/lib/seo/jsonld';
import { JsonLdScript } from '@/components/seo/json-ld';
import { EmptyState } from '@/components/ui/feedback';

/**
 * Rendered per request.
 *
 * The canonical URL, Open Graph URLs and JSON-LD embedded in this page are absolute and
 * come from the **runtime** `SITE_URL`, so the HTML cannot be frozen at build time
 * (where the deployment's domain is not known). The BMS reads this page performs are
 * cached independently by the cache policy registry, so rendering here is cheap.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Categories',
    description: `Browse every ${site.name} category — heels, flats, sandals, totes, shoulder bags and slings.`,
    path: '/categories',
    siteName: site.name,
  });
}

export default async function CategoriesPage() {
  const categories = await getCategories();
  const topLevel = categories.filter((category) =>
    ['shoes', 'bags'].includes(category.slug),
  );
  const rest = categories.filter((category) => !topLevel.includes(category));

  return (
    <div className="container-page pt-8 md:pt-12">
      <header className="mb-8 max-w-2xl">
        <p className="eyebrow mb-2">Collections</p>
        <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.75rem]">
          Shop by category
        </h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
          Two families — shoes and bags — and a small number of shapes inside each. Start where you
          need to be.
        </p>
      </header>

      {categories.length === 0 ? (
        <EmptyState
          title="Categories are unavailable"
          description="Our catalogue could not be loaded right now. Please try again shortly."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 md:gap-6">
            {topLevel.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group relative overflow-hidden rounded-[4px] bg-muted"
              >
                <div className="relative aspect-[4/3] w-full md:aspect-[16/10]">
                  {category.imageUrl ? (
                    <Image
                      src={category.imageUrl}
                      alt={category.name}
                      fill
                      sizes="(min-width: 768px) 48vw, 100vw"
                      className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="absolute inset-0 grain bg-primary-soft" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
                    <div>
                      <h2 className="font-display text-2xl text-white md:text-3xl">{category.name}</h2>
                      {category.description ? (
                        <p className="mt-1 max-w-sm text-[0.8125rem] text-white/85">
                          {category.description}
                        </p>
                      ) : null}
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <ul className="mt-8 grid gap-px overflow-hidden rounded-[4px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((category) => (
              <li key={category.id} className="bg-surface">
                <Link
                  href={`/categories/${category.slug}`}
                  className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/60"
                >
                  <span>
                    <span className="block text-[0.9375rem] text-ink">{category.name}</span>
                    {category.description ? (
                      <span className="mt-0.5 block text-[0.8125rem] text-ink-soft">
                        {category.description}
                      </span>
                    ) : null}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <JsonLdScript
        data={[
          collectionPageJsonLd({
            name: 'Categories',
            path: '/categories',
            items: categories.map((category) => ({
              name: category.name,
              path: `/categories/${category.slug}`,
            })),
          }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Categories', path: '/categories' },
          ]),
        ]}
      />
    </div>
  );
}
