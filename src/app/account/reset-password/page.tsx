import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/components/account/auth-forms';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Choose a new password',
    path: '/account/reset-password',
    noindex: true,
    siteName: site.name,
  });
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="container-page pt-10 pb-16 md:pt-16">
      <div className="mx-auto max-w-md">
        <header className="mb-6 text-center">
          <p className="eyebrow mb-1.5">Account help</p>
          <h1 className="font-display text-[2rem] leading-tight text-ink">Choose a new password</h1>
        </header>
        <div className="rounded-[4px] border border-line bg-surface p-5 md:p-6">
          {token ? (
            <ResetPasswordForm token={token} />
          ) : (
            <div>
              <p className="text-[0.9375rem] text-ink">This reset link is incomplete.</p>
              <p className="mt-1 text-[0.875rem] text-ink-soft">
                Open the link from your email again, or{' '}
                <Link href="/account/forgot-password" className="text-primary underline-offset-4 hover:underline">
                  request a new one
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
