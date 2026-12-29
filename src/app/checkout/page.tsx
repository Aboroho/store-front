import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CheckoutForm } from '@/components/checkout/checkout-form';
import { EmptyState, Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { getCheckoutContext } from '@/features/checkout/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Checkout',
    description: `Complete your ${site.name} order with cash on delivery.`,
    path: '/checkout',
    noindex: true,
    siteName: site.name,
  });
}

export default async function CheckoutPage() {
  const context = await getCheckoutContext();

  if (!context.cart || context.cart.lines.length === 0) {
    redirect('/cart');
  }

  const blockedByGuestCheckout = !context.guestCheckoutEnabled && !context.isSignedIn;

  return (
    <div className="container-page pt-8 md:pt-12">
      <header className="mb-6 md:mb-8">
        <p className="eyebrow mb-1.5">Secure checkout</p>
        <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">
          Cash on delivery
        </h1>
        <p className="mt-2 max-w-xl text-[0.875rem] leading-relaxed text-ink-soft">
          Guest checkout — no account needed. Your order is confirmed by our team by phone before
          dispatch.
        </p>
      </header>

      {!context.codEnabled ? (
        <Alert tone="warning" title="Cash on delivery is temporarily unavailable" className="mb-6">
          We are not accepting new orders right now. Please{' '}
          <Link href="/contact" className="underline underline-offset-2">
            contact us
          </Link>{' '}
          and we will help you complete your order.
        </Alert>
      ) : null}

      {blockedByGuestCheckout ? (
        <EmptyState
          title="Please sign in to continue"
          description="Our store requires an account for checkout. Signing in is quick, and your bag is kept."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link href="/account/login?next=/checkout">Sign in</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/account/register?next=/checkout">Create an account</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <CheckoutForm
          cart={context.cart}
          districts={context.districts}
          defaults={{
            customerName: context.customerName,
            customerPhone: context.customerPhone,
            customerAltPhone: context.customerAltPhone,
            addressLine: context.defaultAddress?.addressLine,
            district: context.defaultAddress?.district,
            upazila: context.defaultAddress?.upazila,
          }}
        />
      )}
    </div>
  );
}
