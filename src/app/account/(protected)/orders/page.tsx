import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { listMyOrders } from '@/features/orders/service';
import { EmptyState } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';
import { formatMoney } from '@/lib/utils/money';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Your orders',
    path: '/account/orders',
    noindex: true,
    siteName: site.name,
  });
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const currentPage = Math.max(1, Number(page ?? 1) || 1);
  const data = await listMyOrders(currentPage);

  return (
    <div>
      <h2 className="mb-4 font-display text-xl text-ink">Your orders</h2>

      {data.orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Your order history and tracking will appear here."
          action={
            <Button asChild>
              <Link href="/products">Shop the collection</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/account/orders/${order.id}`}
                className="flex items-center justify-between gap-4 py-4 transition-colors hover:bg-muted/40"
              >
                <div>
                  <p className="text-[0.9375rem] font-medium text-ink">{order.code}</p>
                  <p className="text-[0.8125rem] text-ink-soft">
                    {order.statusLabel} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                    {order.createdAt
                      ? ` · ${new Date(order.createdAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[0.9375rem] tabular-nums text-ink">{formatMoney(order.total)}</span>
                  <ChevronRight className="h-4 w-4 text-ink-soft" aria-hidden="true" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data.pagination.totalPages > 1 ? (
        <nav aria-label="Order pages" className="mt-6 flex items-center justify-center gap-2">
          {Array.from({ length: data.pagination.totalPages }, (_, index) => index + 1).map((value) => (
            <Link
              key={value}
              href={`/account/orders?page=${value}`}
              aria-current={value === currentPage ? 'page' : undefined}
              className={
                value === currentPage
                  ? 'inline-flex h-9 min-w-9 items-center justify-center rounded-[3px] bg-primary px-2 text-[0.8125rem] text-white'
                  : 'inline-flex h-9 min-w-9 items-center justify-center rounded-[3px] px-2 text-[0.8125rem] text-ink hover:bg-muted'
              }
            >
              {value}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
