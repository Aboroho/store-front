import Link from 'next/link';
import { BRAND, FOOTER_NAV } from '@/config/brand';
import { canonicalPathForSlug } from '@/config/content-routes';
import { CookieSettings } from '@/components/analytics/cookie-settings';
import { DELIVERY_ESTIMATES } from '@/config/commercial';
import { Wordmark } from './wordmark';

export function SiteFooter({
  siteName,
  contactEmail,
  contactPhone,
  pages,
}: {
  siteName: string;
  contactEmail?: string;
  contactPhone?: string;
  pages: Array<{ slug: string; title: string }>;
}) {
  const helpPages = pages.filter((page) =>
    ['about-us', 'privacy-policy', 'terms-and-conditions', 'return-and-exchange', 'shipping-policy'].includes(
      page.slug,
    ),
  );

  return (
    <footer className="mt-16 border-t border-line bg-surface pb-[calc(var(--bottom-nav-height)+1.5rem)] md:pb-10">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-8 md:py-16">
        <div>
          <Wordmark name={siteName} size="sm" className="mb-4" />
          <p className="max-w-xs text-[0.875rem] leading-relaxed text-ink-soft">
            {BRAND.description}
          </p>
          <dl className="mt-5 space-y-1.5 text-[0.875rem] text-ink-soft">
            {contactPhone ? (
              <div className="flex gap-1.5">
                <dt>Call</dt>
                <dd>
                  <a href={`tel:${contactPhone}`} className="text-ink hover:text-primary">
                    {contactPhone}
                  </a>
                </dd>
              </div>
            ) : null}
            {contactEmail ? (
              <div className="flex gap-1.5">
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${contactEmail}`} className="text-ink hover:text-primary">
                    {contactEmail}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        {FOOTER_NAV.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="mb-3 font-sans text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink">
              {group.title}
            </h2>
            <ul className="space-y-2">
              {group.items.map((item) => (
                <li key={`${group.title}-${item.href}`}>
                  <Link href={item.href} className="text-[0.875rem] text-ink-soft hover:text-primary">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {helpPages.length > 0 ? (
          <nav aria-label="Store policies" className="md:col-span-4">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6">
              {helpPages.map((page) => (
                <li key={page.slug}>
                  <Link
                    href={canonicalPathForSlug(page.slug) ?? `/pages/${page.slug}`}
                    className="text-[0.8125rem] text-ink-soft hover:text-primary"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-[0.75rem] text-ink-soft md:flex-row md:items-center md:justify-between">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              © {new Date().getFullYear()} {siteName}. All rights reserved.
            </span>
            <CookieSettings />
          </p>
          <p className="max-w-xl leading-relaxed">
            {DELIVERY_ESTIMATES.insideDhaka.timing} in Dhaka · {DELIVERY_ESTIMATES.outsideDhaka.timing.replace('Usually delivered ', '')} elsewhere. {DELIVERY_ESTIMATES.disclaimer}
          </p>
        </div>
      </div>
    </footer>
  );
}
