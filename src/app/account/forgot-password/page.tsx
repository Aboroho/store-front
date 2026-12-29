import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/account/auth-forms';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Reset your password',
    path: '/account/forgot-password',
    noindex: true,
    siteName: site.name,
  });
}

export default function ForgotPasswordPage() {
  return (
    <div className="container-page pt-10 pb-16 md:pt-16">
      <div className="mx-auto max-w-md">
        <header className="mb-6 text-center">
          <p className="eyebrow mb-1.5">Account help</p>
          <h1 className="font-display text-[2rem] leading-tight text-ink">Reset your password</h1>
          <p className="mt-2 text-[0.875rem] text-ink-soft">
            Enter the email on your account and we will send a reset link if it exists.
          </p>
        </header>
        <div className="rounded-[4px] border border-line bg-surface p-5 md:p-6">
          <ForgotPasswordForm />
        </div>
        <p className="mt-5 text-center text-[0.8125rem] text-ink-soft">
          <Link href="/account/login" className="text-primary underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
