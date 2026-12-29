import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { TrackingDetails } from '@/components/orders/tracking-details';
import { OrderCancel } from '@/components/account/order-cancel';
import { getMyOrderTracking } from '@/features/orders/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Order details',
    path: '/account/orders',
    noindex: true,
    siteName: site.name,
  });
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getMyOrderTracking(id);
  if (!order) notFound();

  const cancellable = !['Shipped', 'Delivered', 'Cancelled', 'Out for delivery'].includes(
    order.statusLabel,
  );

  return (
    <div>
      <Link
        href="/account/orders"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] text-ink-soft transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All orders
      </Link>

      <TrackingDetails order={order} />

      {cancellable ? (
        <div className="mt-6">
          <h2 className="font-display text-lg text-ink">Need to cancel?</h2>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-soft">
            We pass your request to our team immediately. If the order has already been dispatched,
            our team will contact you to arrange a return instead.
          </p>
          <OrderCancel orderId={order.id} />
        </div>
      ) : null}

      <p className="mt-6 text-[0.75rem] text-ink-soft">
        Questions about this order?{' '}
        <Link href="/contact" className="text-primary underline-offset-4 hover:underline">
          Contact our team
        </Link>{' '}
        with the code {order.code}.
      </p>
    </div>
  );
}
