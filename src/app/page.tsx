import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Hero } from '@/components/content/hero';
import { ProductGrid, SectionHeading } from '@/components/catalog/product-grid';
import { getFeaturedProducts, getNewArrivals, getCategories } from '@/features/catalog/service';
import { getHomeBanners, getPromoBanners } from '@/features/content/service';
import { getSite } from '@/lib/site';
import { DELIVERY_ESTIMATES, POLICY_SUMMARY, TRUST_POINTS } from '@/config/commercial';
import { BRAND } from '@/config/brand';

/** Homepage revalidation follows the cached BMS reads (5 minutes). */
export const revalidate = 300;

export default async function HomePage() {
  const [site, banners, promos, featured, newArrivals, categories] = await Promise.all([
    getSite(),
    getHomeBanners(),
    getPromoBanners(),
    getFeaturedProducts(8),
    getNewArrivals(8),
    getCategories(),
  ]);

  const heroBanner = banners[0];
  const promo = promos[0];
  const featuredProducts = featured.slice(0, 8);
  const latest = newArrivals.filter(
    (product) => !featuredProducts.some((featuredProduct) => featuredProduct.id === product.id),
  );
  const topCategories = categories.slice(0, 4);

  return (
    <>
      <Hero banner={heroBanner} />

      {topCategories.length > 0 ? (
        <section aria-labelledby="categories-heading" className="container-page pt-12 md:pt-16">
          <SectionHeading
            eyebrow="Collections"
            title="Shop by category"
            href="/categories"
            linkLabel="All categories"
          />
          <h2 id="categories-heading" className="sr-only">
            Shop by category
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {topCategories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group relative overflow-hidden rounded-[3px] bg-muted"
              >
                <div className="relative aspect-[3/4] w-full">
                  {category.imageUrl ? (
                    <Image
                      src={category.imageUrl}
                      alt={category.name}
                      fill
                      sizes="(min-width: 768px) 23vw, 46vw"
                      className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="absolute inset-0 grain bg-primary-soft" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 md:p-4">
                    <h3 className="font-display text-xl text-white md:text-2xl">{category.name}</h3>
                    {category.productCount ? (
                      <p className="mt-0.5 text-[0.6875rem] uppercase tracking-[0.14em] text-white/80">
                        {category.productCount} pieces
                      </p>
                    ) : null}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {featuredProducts.length > 0 ? (
        <section aria-labelledby="featured-heading" className="container-page pt-14 md:pt-20">
          <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
            <div>
              <p className="eyebrow mb-1.5">Selected for you</p>
              <h2 id="featured-heading" className="font-display text-[1.625rem] leading-tight text-ink md:text-[2rem]">
                Featured pieces
              </h2>
            </div>
            <Link
              href="/products"
              className="link-underline shrink-0 pb-1 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink hover:text-primary"
            >
              View all
            </Link>
          </div>
          <ProductGrid products={featuredProducts} priorityCount={2} prefetchCount={4} />
        </section>
      ) : null}

      <section aria-labelledby="story-heading" className="mt-16 bg-surface py-12 md:mt-20 md:py-16">
        <div className="container-page grid items-center gap-8 md:grid-cols-2 md:gap-14">
          <div className="relative order-2 md:order-1">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] bg-muted md:aspect-[5/4]">
              <Image
                src={promo?.imageUrl ?? '/images/editorial-atelier.jpg'}
                alt={promo?.altText ?? 'Tasnim bags arranged on a linen surface'}
                fill
                sizes="(min-width: 768px) 46vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
          <div className="order-1 md:order-2">
            <p className="eyebrow mb-3">The {BRAND.name} approach</p>
            <h2 id="story-heading" className="font-display text-[1.875rem] leading-tight text-ink md:text-[2.5rem]">
              Elegance is a decision, not a decoration
            </h2>
            <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-soft">
              {promo?.description ??
                'Each style is chosen for how it feels in the hand and how it works with a real wardrobe — clean lines, considered hardware and materials that hold their shape season after season.'}
            </p>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
              We keep the collection small on purpose. Fewer pieces, better chosen, easier to
              fall in love with.
            </p>
            <Link
              href="/about"
              className="mt-6 inline-flex items-center gap-2 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-primary hover:text-primary-hover"
            >
              Our story
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {latest.length > 0 ? (
        <section aria-labelledby="new-heading" className="container-page pt-14 md:pt-20">
          <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
            <div>
              <p className="eyebrow mb-1.5">Just arrived</p>
              <h2 id="new-heading" className="font-display text-[1.625rem] leading-tight text-ink md:text-[2rem]">
                New in
              </h2>
            </div>
            <Link
              href="/products?sort=newest"
              className="link-underline shrink-0 pb-1 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink hover:text-primary"
            >
              See all
            </Link>
          </div>
          <ProductGrid products={latest.slice(0, 4)} />
        </section>
      ) : null}

      <section aria-labelledby="trust-heading" className="container-page mt-16 md:mt-20">
        <h2 id="trust-heading" className="sr-only">
          Why shop with {site.name}
        </h2>
        <div className="grid gap-px overflow-hidden rounded-[4px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_POINTS.map((point) => (
            <div key={point.title} className="bg-surface p-5 md:p-6">
              <h3 className="font-display text-lg text-ink">{point.title}</h3>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
                {point.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="delivery-heading" className="container-page mt-12 md:mt-16">
        <div className="rounded-[4px] bg-surface p-5 md:p-8">
          <h2 id="delivery-heading" className="font-display text-xl text-ink md:text-2xl">
            Delivery &amp; returns
          </h2>
          <dl className="mt-4 grid gap-5 text-[0.875rem] sm:grid-cols-3">
            <div>
              <dt className="font-medium text-ink">{DELIVERY_ESTIMATES.insideDhaka.label}</dt>
              <dd className="mt-1 leading-relaxed text-ink-soft">
                {DELIVERY_ESTIMATES.insideDhaka.charge} · {DELIVERY_ESTIMATES.insideDhaka.timing}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-ink">{DELIVERY_ESTIMATES.outsideDhaka.label}</dt>
              <dd className="mt-1 leading-relaxed text-ink-soft">
                {DELIVERY_ESTIMATES.outsideDhaka.charge} · {DELIVERY_ESTIMATES.outsideDhaka.timing}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-ink">Cash on delivery</dt>
              <dd className="mt-1 leading-relaxed text-ink-soft">{POLICY_SUMMARY.cod}</dd>
            </div>
          </dl>
          <p className="mt-4 text-[0.75rem] leading-relaxed text-ink-soft">
            {DELIVERY_ESTIMATES.disclaimer}{' '}
            <Link href="/shipping-policy" className="underline underline-offset-2 hover:text-primary">
              Shipping policy
            </Link>{' '}
            ·{' '}
            <Link href="/return-and-exchange" className="underline underline-offset-2 hover:text-primary">
              Returns &amp; exchange
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
