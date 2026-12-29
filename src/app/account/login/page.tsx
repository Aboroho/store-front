import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/account/auth-forms';
import { getCurrentCustomer } from '@/lib/session/customer';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Sign in',
    description: `Sign in to your ${site.name} account to see orders, addresses and saved items.`,
    path: '/account/login',
    noindex: true,
    siteName: site.name,
  });
}

export default async function LoginPage() {
  const customer = await getCurrentCustomer();
  if (customer) redirect('/account');

  return (
    <div className="container-page pt-10 pb-16 md:pt-16">
      <div className="mx-auto max-w-md">
        <header className="mb-6 text-center">
          <p className="eyebrow mb-1.5">Your account</p>
          <h1 className="font-display text-[2rem] leading-tight text-ink">Welcome back</h1>
          <p className="mt-2 text-[0.875rem] text-ink-soft">
            Sign in to see your orders and saved pieces.
          </p>
        </header>

        <div className="rounded-[4px] border border-line bg-surface p-5 md:p-6">
          <Suspense fallback={<div className="h-64" />}>
            <LoginForm />
          </Suspense>
        </div>

        <p className="mt-5 text-center text-[0.8125rem] text-ink-soft">
          Prefer not to sign in?{' '}
          <Link href="/products" className="text-primary underline-offset-4 hover:underline">
            Continue shopping
          </Link>{' '}
          — guest checkout is available.
        </p>
      </div>
    </div>
  );
}
