import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentCustomer } from '@/lib/session/customer';
import { AccountNav } from '@/components/account/account-nav';

/** Every page in this group requires a valid BMS customer session. */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const customer = await getCurrentCustomer();
  if (!customer) redirect('/account/login?next=/account');

  return (
    <div className="container-page pt-8 md:pt-12">
      <header className="mb-6">
        <p className="eyebrow mb-1.5">Your account</p>
        <h1 className="font-display text-[1.875rem] leading-tight text-ink md:text-[2.5rem]">
          Hello, {customer.name.split(' ')[0]}
        </h1>
        {customer.phone ? (
          <p className="mt-1 text-[0.8125rem] text-ink-soft">{customer.phone}</p>
        ) : null}
      </header>

      <div className="grid gap-8 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-12">
        <AccountNav />
        <div>{children}</div>
      </div>

      <p className="mt-12 text-[0.75rem] text-ink-soft">
        Need help with an order?{' '}
        <Link href="/contact" className="text-primary underline-offset-4 hover:underline">
          Contact our team
        </Link>
        .
      </p>
    </div>
  );
}
