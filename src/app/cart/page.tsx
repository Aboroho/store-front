import type { Metadata } from 'next';
import Link from 'next/link';
import { CartClient } from '@/components/cart/cart-client';
import { EmptyState } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { getCartForDisplay } from '@/features/cart/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Your bag',
    description: `Review the items in your ${site.name} bag before checkout.`,
    path: '/cart',
    noindex: true,
    siteName: site.name,
  });
}

export default async function CartPage() {
  const [cart, site] = await Promise.all([getCartForDisplay(), getSite()]);

  return (
    <div className="container-page pt-8 md:pt-12">
      <header className="mb-6 md:mb-8">
        <p className="eyebrow mb-1.5">Checkout</p>
        <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">Your bag</h1>
      </header>

      {!cart || cart.lines.length === 0 ? (
        <EmptyState
          title="Your bag is empty"
          description="Once you add a piece it will appear here, ready for checkout."
          action={
            <Button asChild>
              <Link href="/products">Shop the collection</Link>
            </Button>
          }
        />
      ) : (
        <CartClient initialCart={cart} codEnabled={site.codEnabled} />
      )}
    </div>
  );
}
