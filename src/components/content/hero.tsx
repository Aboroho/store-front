import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { BannerView } from '@/features/content/types';
import { BRAND } from '@/config/brand';

/**
 * Image-led hero.
 *
 * When the store publishes a `HOME_HERO` banner the hero renders that artwork with
 * real art direction: a `<picture>` element picks the desktop or mobile crop *before*
 * downloading, so a phone never fetches the widescreen file and only one image is
 * prioritised for LCP. Without a banner the designed brand composition is used — no
 * invented campaign, no fabricated discount.
 */
export function Hero({ banner }: { banner?: BannerView }) {
  if (!banner) {
    return (
      <section className="relative isolate bg-cream">
        <div className="container-page pt-8 md:grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-center md:gap-14 md:pt-14 lg:gap-20">
          <div className="md:pb-16">
            <p className="eyebrow">{BRAND.tagline}</p>
            <h1 className="mt-3 font-display text-[2.375rem] leading-[1.04] text-ink sm:text-[3rem] md:text-[3.75rem]">
              Shoes and bags,
              <br />
              chosen with care
            </h1>
            <p className="mt-4 max-w-sm text-[0.9375rem] leading-relaxed text-ink-soft">
              A considered edit of women&rsquo;s footwear and handbags for Bangladesh — refined
              shapes, honest materials, quiet detail.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/products"
                className="inline-flex min-h-11 items-center gap-2 bg-primary px-7 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-primary-hover"
              >
                Shop the collection
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/categories/bags"
                className="inline-flex min-h-11 items-center px-1 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink underline-offset-[6px] transition-colors hover:text-primary hover:underline"
              >
                Bags
              </Link>
            </div>
          </div>

          <div className="relative mt-8 md:mt-0">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted sm:aspect-[5/5] md:aspect-[4/5]">
              <Image
                src="/images/hero-editorial.jpg"
                alt="A cognac leather handbag styled on a warm neutral surface"
                fill
                priority
                sizes="(min-width: 768px) 52vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  const ctaHref = banner.ctaUrl ?? '/products';
  const alt = banner.altText;

  return (
    <section className="relative isolate overflow-hidden bg-muted">
      <div className="relative aspect-[4/5] w-full sm:aspect-[16/11] md:aspect-[21/9]">
        {/* Art direction without a double download: the browser resolves <source> first. */}
        <picture>
          <source media="(min-width: 768px)" srcSet={banner.imageUrl} />
          <img
            src={banner.mobileImageUrl ?? banner.imageUrl}
            alt={alt}
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/20 to-ink/5 md:bg-gradient-to-r md:from-ink/55 md:via-ink/15 md:to-transparent"
        />

        <div className="absolute inset-0 flex items-end md:items-center">
          <div className="container-page w-full pb-7 md:pb-0">
            <div className="max-w-md text-white md:max-w-lg">
              {banner.title ? (
                <h1 className="font-display text-[2.125rem] leading-[1.05] sm:text-[2.75rem] md:text-[3.5rem]">
                  {banner.title}
                </h1>
              ) : null}
              {banner.description ? (
                <p className="mt-2.5 max-w-sm text-[0.875rem] leading-relaxed text-white/90 md:mt-3 md:text-[0.9375rem]">
                  {banner.description}
                </p>
              ) : null}
              {banner.ctaText ? (
                <Link
                  href={ctaHref}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 bg-white px-6 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink transition-colors hover:bg-cream"
                >
                  {banner.ctaText}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
