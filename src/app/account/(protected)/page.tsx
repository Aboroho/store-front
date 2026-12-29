import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, MapPin, Package, User } from 'lucide-react';
import { getCurrentCustomer } from '@/lib/session/customer';
import { listMyOrders } from '@/features/orders/service';
import { getWishlistItems } from '@/features/wishlist/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';
import { formatMoney } from '@/lib/utils/money';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Account overview',
    path: '/account',
    noindex: true,
    siteName: site.name,
  });
}

export default async function AccountOverviewPage() {
  const [customer, orders, wishlist] = await Promise.all([
    getCurrentCustomer(),
    listMyOrders(1),
    getWishlistItems(),
  ]);

  const latest = orders.orders.slice(0, 3);

  return (
    <div className="space-y-8">
      <section aria-labelledby="orders-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="orders-heading" className="font-display text-xl text-ink">
            Recent orders
          </h2>
          <Link
            href="/account/orders"
            className="text-[0.8125rem] font-medium text-primary underline-offset-4 hover:underline"
          >
            All orders
          </Link>
        </div>

        {latest.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-line-strong p-6">
            <p className="flex items-center gap-2 text-[0.9375rem] text-ink">
              <Package className="h-4 w-4 text-ink-soft" aria-hidden="true" />
              No orders yet
            </p>
            <p className="mt-1 text-[0.875rem] text-ink-soft">
              When you place an order it will appear here with live tracking.
            </p>
            <Link
              href="/products"
              className="mt-3 inline-flex items-center gap-1 text-[0.875rem] font-medium text-primary hover:underline"
            >
              Start shopping <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {latest.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <p className="text-[0.9375rem] font-medium text-ink">{order.code}</p>
                  <p className="text-[0.8125rem] text-ink-soft">
                    {order.statusLabel}
                    {order.createdAt
                      ? ` · ${new Date(order.createdAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[0.9375rem] tabular-nums text-ink">{formatMoney(order.total)}</span>
                  <Link
                    href={`/account/orders/${order.id}`}
                    className="text-[0.8125rem] font-medium text-primary underline-offset-4 hover:underline"
                  >
                    View
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/account/addresses"
          className="rounded-[4px] border border-line bg-surface p-4 transition-colors hover:border-primary"
        >
          <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
          <p className="mt-2 text-[0.9375rem] text-ink">Addresses</p>
          <p className="text-[0.8125rem] text-ink-soft">
            {customer?.addresses.length ?? 0} saved
          </p>
        </Link>
        <Link
          href="/account/profile"
          className="rounded-[4px] border border-line bg-surface p-4 transition-colors hover:border-primary"
        >
          <User className="h-4 w-4 text-primary" aria-hidden="true" />
          <p className="mt-2 text-[0.9375rem] text-ink">Profile</p>
          <p className="text-[0.8125rem] text-ink-soft">{customer?.email}</p>
        </Link>
        <Link
          href="/wishlist"
          className="rounded-[4px] border border-line bg-surface p-4 transition-colors hover:border-primary"
        >
          <Package className="h-4 w-4 text-primary" aria-hidden="true" />
          <p className="mt-2 text-[0.9375rem] text-ink">Wishlist</p>
          <p className="text-[0.8125rem] text-ink-soft">{wishlist.length} saved</p>
        </Link>
      </div>
    </div>
  );
}
