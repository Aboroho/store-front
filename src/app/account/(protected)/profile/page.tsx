import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ProfileForm, PasswordForm } from '@/components/account/profile-forms';
import { SignOutButton } from '@/components/account/auth-forms';
import { getCurrentCustomer } from '@/lib/session/customer';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Profile & password',
    path: '/account/profile',
    noindex: true,
    siteName: site.name,
  });
}

export default async function ProfilePage() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect('/account/login');

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 font-display text-xl text-ink">Your details</h2>
        <ProfileForm customer={customer} />
      </section>

      <section className="border-t border-line pt-8">
        <h2 className="mb-1 font-display text-xl text-ink">Password</h2>
        <p className="mb-3 text-[0.8125rem] text-ink-soft">
          Changing your password signs out your other devices.
        </p>
        <PasswordForm />
      </section>

      <section className="border-t border-line pt-8 md:hidden">
        <SignOutButton />
      </section>
    </div>
  );
}
