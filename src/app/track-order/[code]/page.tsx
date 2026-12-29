import type { Metadata } from 'next';
import { TrackOrderForm } from '@/components/orders/track-order-form';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Track your order',
    description: `Look up the status of a ${site.name} order.`,
    path: '/track-order',
    noindex: true,
    siteName: site.name,
  });
}

export default async function TrackOrderCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  return (
    <div className="container-page pt-8 md:pt-12">
      <header className="mb-6 max-w-2xl md:mb-8">
        <p className="eyebrow mb-1.5">Order tracking</p>
        <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">
          Order {decodeURIComponent(code)}
        </h1>
        <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-soft">
          Confirm the mobile number used on this order to view its status.
        </p>
      </header>
      <TrackOrderForm initialCode={decodeURIComponent(code)} />
    </div>
  );
}
