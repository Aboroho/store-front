import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Package, Phone } from 'lucide-react';
import { getLastOrder } from '@/lib/session/checkout';
import { customerStatusLabel, paymentStatusLabel } from '@/lib/bms/mappers';
import { EmptyState } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { getSite } from '@/lib/site';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { formatMoney } from '@/lib/utils/money';
import { DELIVERY_ESTIMATES } from '@/config/commercial';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Order confirmed',
    path: '/checkout/success',
    noindex: true,
    siteName: site.name,
  });
}

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  const record = await getLastOrder(code);
  const site = await getSite();

  if (!record) {
    return (
      <div className="container-page pt-10 md:pt-16">
        <EmptyState
          title="No recent order to show here"
          description="If you placed an order, you can look it up with your order code and mobile number."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link href="/track-order">Track an order</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/products">Continue shopping</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const order = record.order;
  const total = order.customerCollectable ?? order.total;

  return (
    <div className="container-page pt-8 pb-16 md:pt-12">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="eyebrow mt-4">Thank you</p>
          <h1 className="mt-1 font-display text-[2rem] leading-tight text-ink md:text-[2.75rem]">
            Your order is confirmed
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-soft">
            Our team will call {order.customerPhone ?? 'you'} to confirm the order before dispatch.
          </p>
        </div>

        <div className="mt-8 rounded-[4px] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <p className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">Order code</p>
              <p className="text-[1.125rem] font-medium tracking-wide text-ink">{order.code}</p>
            </div>
            <div className="text-right">
              <p className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">Status</p>
              <p className="text-[0.9375rem] text-ink">
                {customerStatusLabel(order.status, order.statusLabel)}
              </p>
            </div>
          </div>

          <ul className="divide-y divide-line px-5">
            {(order.items ?? []).map((line, index) => (
              <li key={`${line.sku ?? line.title}-${index}`} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <p className="text-[0.9375rem] text-ink">{line.title}</p>
                  <p className="text-[0.8125rem] text-ink-soft">
                    {line.variant ? `${line.variant} · ` : ''}Qty {line.quantity}
                  </p>
                </div>
                <p className="shrink-0 text-[0.875rem] tabular-nums text-ink">
                  {formatMoney(line.lineTotal ?? line.unitPrice)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="space-y-2 border-t border-line px-5 py-4 text-[0.875rem]">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(order.subtotal)}</dd>
            </div>
            {order.discount && order.discount !== '0.00' ? (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd className="tabular-nums">−{formatMoney(order.discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-ink-soft">Delivery</dt>
              <dd className="tabular-nums">{formatMoney(order.deliveryCharge)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-[1.0625rem] font-medium">
              <dt>Total to pay on delivery</dt>
              <dd className="tabular-nums">{formatMoney(total)}</dd>
            </div>
            <div className="flex justify-between pt-1 text-[0.8125rem] text-ink-soft">
              <dt>Payment</dt>
              <dd>Cash on Delivery · {paymentStatusLabel(order.paymentStatus)}</dd>
            </div>
          </dl>

          <div className="border-t border-line px-5 py-4">
            <p className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">Delivering to</p>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink">
              {order.customerName}
              <br />
              {order.deliveryAddress}
              {order.deliveryUpazila ? `, ${order.deliveryUpazila}` : ''}
              {order.deliveryDistrict ? `, ${order.deliveryDistrict}` : ''}
              <br />
              {order.customerPhone}
            </p>
            {order.deliveryNote ? (
              <p className="mt-2 text-[0.8125rem] text-ink-soft">Note: {order.deliveryNote}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-[4px] bg-surface p-4">
            <p className="flex items-center gap-2 text-[0.875rem] font-medium text-ink">
              <Package className="h-4 w-4 text-primary" aria-hidden="true" />
              What happens next
            </p>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              We confirm by phone, then dispatch. {DELIVERY_ESTIMATES.insideDhaka.timing} inside
              Dhaka; {DELIVERY_ESTIMATES.outsideDhaka.timing.toLowerCase()} elsewhere.
            </p>
          </div>
          <div className="rounded-[4px] bg-surface p-4">
            <p className="flex items-center gap-2 text-[0.875rem] font-medium text-ink">
              <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
              Need to change something?
            </p>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">
              {site.contactPhone ? (
                <>
                  Call{' '}
                  <a href={`tel:${site.contactPhone}`} className="text-primary hover:underline">
                    {site.contactPhone}
                  </a>{' '}
                  or email{' '}
                </>
              ) : (
                <>Email </>
              )}
              <a href={`mailto:${site.contactEmail}`} className="text-primary hover:underline">
                {site.contactEmail}
              </a>{' '}
              with your order code.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href={`/track-order?code=${encodeURIComponent(order.code)}`}>Track this order</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/products">Continue shopping</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
