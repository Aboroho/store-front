import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { BannerView } from '@/features/content/types';
import { BRAND } from '@/config/brand';

/**
 * Editorial hero. Uses the BMS `HOME_HERO` banner when published (desktop and mobile
 * crops) and falls back to designed brand typography otherwise — never a fabricated
 * promotion.
 */
export function Hero({ banner }: { banner?: BannerView }) {
  if (!banner) {
    return (
      <section className="relative isolate overflow-hidden bg-cream">
        <div className="container-page grid items-center gap-8 py-10 md:grid-cols-2 md:gap-12 md:py-16">
          <div className="animate-fade-up">
            <p className="eyebrow mb-3">{BRAND.tagline}</p>
            <h1 className="font-display text-[2.5rem] leading-[1.05] text-ink sm:text-[3.25rem] md:text-[4rem]">
              Shoes and bags, chosen with care
            </h1>
            <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-ink-soft">
              A considered edit of women&rsquo;s footwear and handbags for Bangladesh — refined
              shapes, honest materials and quiet detail.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/products"
                className="inline-flex h-12 items-center gap-2 rounded-[3px] bg-primary px-7 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
              >
                Shop the collection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/categories/bags"
                className="inline-flex h-12 items-center rounded-[3px] border border-line-strong px-6 text-sm font-medium text-ink transition-colors hover:border-primary hover:text-primary"
              >
                Explore bags
              </Link>
            </div>
            <p className="mt-6 text-[0.75rem] uppercase tracking-[0.16em] text-ink-soft">
              Cash on delivery · Nationwide
            </p>
          </div>

          <div className="relative">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[4px] bg-muted sm:aspect-[5/6] md:aspect-[4/5]">
              <Image
                src="/images/hero-editorial.jpg"
                alt="Tasnim handbag styled on a warm neutral background"
                fill
                priority
                sizes="(min-width: 768px) 46vw, 100vw"
                className="object-cover"
              />
            </div>
            <div className="pointer-events-none absolute -bottom-4 -left-4 hidden h-24 w-24 border border-line-strong md:block" aria-hidden="true" />
          </div>
        </div>
      </section>
    );
  }

  const ctaHref = banner.ctaUrl ?? '/products';

  return (
    <section className="relative isolate overflow-hidden bg-muted">
      <div className="relative aspect-[4/5] w-full sm:aspect-[16/10] md:aspect-[16/7] lg:aspect-[2.35/1]">
        <Image
          src={banner.mobileImageUrl ?? banner.imageUrl}
          alt={banner.altText}
          fill
          priority
          sizes="100vw"
          className="object-cover md:hidden"
        />
        <Image
          src={banner.imageUrl}
          alt={banner.altText}
          fill
          priority
          sizes="100vw"
          className="hidden object-cover md:block"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/15 to-transparent md:bg-gradient-to-r md:from-ink/50 md:via-ink/10 md:to-transparent" />
        <div className="absolute inset-0 flex items-end md:items-center">
          <div className="container-page w-full pb-8 md:pb-0">
            <div className="max-w-lg text-white">
              {banner.title ? (
                <h1 className="font-display text-[2.25rem] leading-[1.08] drop-shadow-sm sm:text-5xl md:text-[3.75rem]">
                  {banner.title}
                </h1>
              ) : null}
              {banner.description ? (
                <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-white/90">
                  {banner.description}
                </p>
              ) : null}
              {banner.ctaText ? (
                <Link
                  href={ctaHref}
                  className="mt-6 inline-flex h-12 items-center gap-2 rounded-[3px] bg-white px-6 text-sm font-medium text-ink transition-colors hover:bg-cream"
                >
                  {banner.ctaText}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
