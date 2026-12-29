import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Banknote, RotateCcw, Truck } from 'lucide-react';
import { Hero } from '@/components/content/hero';
import { ProductGrid, SectionHeading } from '@/components/catalog/product-grid';
import { getFeaturedProducts, getNewArrivals, getCategories } from '@/features/catalog/service';
import { getHomeBanners, getPromoBanners } from '@/features/content/service';
import { getDeliveryOverview } from '@/features/commerce/delivery';
import { getSite } from '@/lib/site';
import { POLICY_SUMMARY } from '@/config/commercial';
import { BRAND } from '@/config/brand';

/** Homepage revalidation follows the cached BMS reads (5 minutes). */
/**
 * Rendered per request.
 *
 * The canonical URL, Open Graph URLs and JSON-LD embedded in this page are absolute and
 * come from the **runtime** `SITE_URL`, so the HTML cannot be frozen at build time
 * (where the deployment's domain is not known). The BMS reads this page performs are
 * cached independently by the cache policy registry, so rendering here is cheap.
 */
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [site, banners, promos, featured, newArrivals, categories, delivery] = await Promise.all([
    getSite(),
    getHomeBanners(),
    getPromoBanners(),
    getFeaturedProducts(4),
    getNewArrivals(4),
    getCategories(),
    getDeliveryOverview(),
  ]);

  const heroBanner = banners[0];
  const promo = promos[0];
  const latest = newArrivals.slice(0, 4);
  const latestIds = new Set(latest.map((product) => product.id));
  const featuredPieces = featured.filter((product) => !latestIds.has(product.id)).slice(0, 4);
  // Shoes and bags first: these are the two entry points the shop is built around.
  const categoryEntries = ['shoes', 'bags']
    .map((slug) => categories.find((category) => category.slug === slug))
    .filter((category): category is NonNullable<typeof category> => Boolean(category));
  const otherCategories = categories
    .filter((category) => !['shoes', 'bags'].includes(category.slug))
    .slice(0, 2);
  const homeCategories = [...categoryEntries, ...otherCategories];
  const rates = [delivery.insideDhaka, delivery.outsideDhaka]
    .filter((rate): rate is NonNullable<typeof rate> => rate !== null)
    .filter((rate, position, all) => all.findIndex((entry) => entry.label === rate.label) === position);

  return (
    <>
      <Hero banner={heroBanner} />

      {homeCategories.length > 0 ? (
        <section aria-labelledby="categories-heading" className="container-page pt-11 md:pt-16">
          <SectionHeading
            eyebrow="Collections"
            title="Where to start"
            href="/categories"
            linkLabel="All categories"
          />
          <h2 id="categories-heading" className="sr-only">
            Shop by category
          </h2>
          <div className="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
            {homeCategories.map((category, index) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group relative block overflow-hidden bg-muted"
              >
                <div
                  className={
                    index < 2
                      ? 'relative aspect-[3/4] w-full md:aspect-[4/5]'
                      : 'relative aspect-[3/4] w-full'
                  }
                >
                  {category.imageUrl ? (
                    <Image
                      src={category.imageUrl}
                      alt={category.name}
                      fill
                      sizes="(min-width: 1024px) 24vw, 50vw"
                      className="object-cover transition-transform duration-[900ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.035]"
                    />
                  ) : (
                    <div className="absolute inset-0 grain bg-primary-soft" />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/10 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 md:p-4">
                    <div>
                      <h3 className="font-display text-[1.25rem] leading-tight text-white md:text-[1.5rem]">
                        {category.name}
                      </h3>
                      {category.productCount ? (
                        <p className="mt-0.5 text-[0.625rem] uppercase tracking-[0.16em] text-white/75">
                          {category.productCount} {category.productCount === 1 ? 'piece' : 'pieces'}
                        </p>
                      ) : null}
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-white/80 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {latest.length > 0 ? (
        <section aria-labelledby="new-heading" className="container-page pt-12 md:pt-20">
          <div className="mb-5 flex items-end justify-between gap-4 md:mb-8">
            <div>
              <p className="eyebrow mb-1.5">Just arrived</p>
              <h2
                id="new-heading"
                className="font-display text-[1.75rem] leading-tight text-ink md:text-[2.125rem]"
              >
                New in
              </h2>
            </div>
            <Link
              href="/products?sort=newest"
              className="link-underline shrink-0 pb-1 text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-ink hover:text-primary"
            >
              See all
            </Link>
          </div>
          <ProductGrid products={latest} priorityCount={2} prefetchCount={4} />
        </section>
      ) : null}

      {featuredPieces.length > 0 ? (
        <section aria-labelledby="featured-heading" className="container-page pt-12 md:pt-20">
          <div className="mb-5 flex items-end justify-between gap-4 md:mb-8">
            <div>
              <p className="eyebrow mb-1.5">Selected for you</p>
              <h2
                id="featured-heading"
                className="font-display text-[1.75rem] leading-tight text-ink md:text-[2.125rem]"
              >
                The edit
              </h2>
            </div>
            <Link
              href="/products"
              className="link-underline shrink-0 pb-1 text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-ink hover:text-primary"
            >
              View all
            </Link>
          </div>
          <ProductGrid products={featuredPieces} prefetchCount={2} />
        </section>
      ) : null}

      {promo ? (
        <section aria-labelledby="story-heading" className="mt-14 bg-surface py-12 md:mt-20 md:py-16">
          <div className="container-page grid items-center gap-7 md:grid-cols-2 md:gap-14">
            <div className="relative aspect-[5/4] w-full overflow-hidden bg-muted">
              <Image
                src={promo.imageUrl}
                alt={promo.altText}
                fill
                sizes="(min-width: 768px) 46vw, 100vw"
                className="object-cover"
              />
            </div>
            <div>
              <p className="eyebrow mb-2.5">The {BRAND.name} approach</p>
              <h2
                id="story-heading"
                className="font-display text-[1.875rem] leading-[1.12] text-ink md:text-[2.5rem]"
              >
                {promo.title ?? 'Elegance is a decision, not a decoration'}
              </h2>
              {promo.description ? (
                <p className="mt-3.5 max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft">
                  {promo.description}
                </p>
              ) : null}
              <Link
                href={promo.ctaUrl ?? '/about'}
                className="mt-5 inline-flex min-h-11 items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.14em] text-primary transition-colors hover:text-primary-hover"
              >
                {promo.ctaText ?? 'Our story'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="service-heading" className="container-page py-12 md:py-16">
        <h2 id="service-heading" className="sr-only">
          Shopping with {site.name}
        </h2>
        <div className="grid gap-7 border-y border-line py-8 sm:grid-cols-3 sm:gap-8">
          <div className="flex gap-3">
            <Banknote className="mt-0.5 h-[1.15rem] w-[1.15rem] shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-ink">
                Cash on delivery
              </h3>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
                {site.codEnabled
                  ? POLICY_SUMMARY.cod
                  : 'Payment is confirmed with you by our team before dispatch.'}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <Truck className="mt-0.5 h-[1.15rem] w-[1.15rem] shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-ink">
                Delivery
              </h3>
              {rates.length > 0 ? (
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
                  {rates.map((rate, index) => (
                    <span key={rate.label}>
                      {index > 0 ? ' · ' : ''}
                      {rate.label} <span className="text-ink">{rate.chargeLabel}</span>
                    </span>
                  ))}
                  <span className="block">{POLICY_SUMMARY.charges}</span>
                </p>
              ) : (
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
                  {POLICY_SUMMARY.charges}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <RotateCcw className="mt-0.5 h-[1.15rem] w-[1.15rem] shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-ink">
                Returns &amp; exchange
              </h3>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
                {POLICY_SUMMARY.exchange}{' '}
                <Link
                  href="/return-and-exchange"
                  className="underline decoration-line-strong underline-offset-4 hover:text-primary"
                >
                  Read the policy
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
