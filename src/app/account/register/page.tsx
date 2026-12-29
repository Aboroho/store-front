import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/account/auth-forms';
import { getCurrentCustomer } from '@/lib/session/customer';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Create an account',
    description: `Create a ${site.name} account to track orders and save your details.`,
    path: '/account/register',
    noindex: true,
    siteName: site.name,
  });
}

export default async function RegisterPage() {
  const customer = await getCurrentCustomer();
  if (customer) redirect('/account');

  return (
    <div className="container-page pt-10 pb-16 md:pt-16">
      <div className="mx-auto max-w-md">
        <header className="mb-6 text-center">
          <p className="eyebrow mb-1.5">Your account</p>
          <h1 className="font-display text-[2rem] leading-tight text-ink">Create an account</h1>
          <p className="mt-2 text-[0.875rem] text-ink-soft">
            Faster checkout, order history and a wishlist that follows you.
          </p>
        </header>

        <div className="rounded-[4px] border border-line bg-surface p-5 md:p-6">
          <Suspense fallback={<div className="h-96" />}>
            <RegisterForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
