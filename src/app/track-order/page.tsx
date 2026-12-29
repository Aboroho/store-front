import type { Metadata } from 'next';
import { TrackOrderForm } from '@/components/orders/track-order-form';
import { getSite } from '@/lib/site';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd, webPageJsonLd } from '@/lib/seo/jsonld';
import { JsonLdScript } from '@/components/seo/json-ld';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Track your order',
    description: `Track a ${site.name} order with your order code and mobile number — no account needed.`,
    path: '/track-order',
    noindex: true,
    siteName: site.name,
  });
}

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; phone?: string }>;
}) {
  const { code, phone } = await searchParams;

  return (
    <div className="container-page pt-8 md:pt-12">
      <header className="mb-6 max-w-2xl md:mb-8">
        <p className="eyebrow mb-1.5">Order tracking</p>
        <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">
          Where is my order?
        </h1>
        <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-soft">
          Enter your order code and the mobile number you used at checkout. No account required.
        </p>
      </header>

      <TrackOrderForm initialCode={code ?? ''} initialPhone={phone ?? ''} />

      <JsonLdScript
        data={[
          webPageJsonLd({ name: 'Track your order', path: '/track-order' }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Track order', path: '/track-order' },
          ]),
        ]}
      />
    </div>
  );
}
