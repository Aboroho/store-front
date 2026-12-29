import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter/wght.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/noto-sans-bengali/bengali-400.css';
import '@/styles/globals.css';

import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { CartCountSync } from '@/components/layout/cart-count-sync';
import { Providers } from '@/components/layout/providers';
import { ConsentBanner } from '@/components/analytics/consent-banner';
import { JsonLdScript } from '@/components/seo/json-ld';
import { getSite } from '@/lib/site';
import { getAnnouncementBanner, getPublishedPages } from '@/features/content/service';
import { getAnalyticsConfig } from '@/lib/analytics/server';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/metadata';
import { BRAND } from '@/config/brand';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F5' },
    { media: '(prefers-color-scheme: dark)', color: '#FAF8F5' },
  ],
  colorScheme: 'light',
};

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  const title = site.seoTitle || `${site.name} — ${BRAND.tagline}`;

  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s · ${site.name}` },
    description: site.seoDescription,
    applicationName: site.name,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      siteName: site.name,
      title,
      description: site.seoDescription,
      locale: BRAND.locale,
      url: siteUrl(),
    },
    twitter: { card: 'summary_large_image', title, description: site.seoDescription },
    robots: { index: true, follow: true },
    icons: { icon: '/favicon.svg' },
    formatDetection: { telephone: false, address: false, email: false },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [site, announcement, pages, analyticsConfig] = await Promise.all([
    getSite(),
    getAnnouncementBanner(),
    getPublishedPages(),
    getAnalyticsConfig(),
  ]);

  return (
    <html lang="en">
      <body className="antialiased">
        <Providers analyticsConfig={analyticsConfig}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-[3px] focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
          >
            Skip to content
          </a>

          <SiteHeader siteName={site.name} logoUrl={site.logoUrl} cartCount={0} announcement={announcement} />

          {/* Bottom spacing clears the fixed mobile tab bar and the home indicator. */}
          <main
            id="main"
            className="min-h-[60vh] pb-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] md:pb-0"
          >
            {children}
          </main>

          <SiteFooter
            siteName={site.name}
            contactEmail={site.contactEmail}
            contactPhone={site.contactPhone}
            pages={pages}
          />

          <MobileTabBar />
          <CartCountSync />
          <ConsentBanner />
        </Providers>

        <JsonLdScript
          data={[
            organizationJsonLd({
              name: site.name,
              logoUrl: site.logoUrl,
              email: site.contactEmail,
              phone: site.contactPhone,
              // Canonical runtime origin, never a BMS-configured or build-time value.
              url: siteUrl(),
            }),
            websiteJsonLd(site.name),
          ]}
        />
      </body>
    </html>
  );
}
