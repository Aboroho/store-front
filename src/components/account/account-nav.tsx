'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';
import { SignOutButton } from './auth-forms';

const LINKS = [
  { href: '/account', label: 'Overview' },
  { href: '/account/orders', label: 'Orders' },
  { href: '/account/addresses', label: 'Addresses' },
  { href: '/account/profile', label: 'Profile & password' },
  { href: '/wishlist', label: 'Wishlist' },
];

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="md:sticky md:top-24 md:self-start">
      <ul className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:px-0">
        {LINKS.map((link) => {
          const active = pathname === link.href;
          return (
            <li key={link.href} className="shrink-0">
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'block whitespace-nowrap rounded-[3px] px-3 py-2 text-[0.875rem] transition-colors',
                  active ? 'bg-primary-soft font-medium text-primary' : 'text-ink-soft hover:bg-muted hover:text-ink',
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 hidden md:block">
        <SignOutButton />
      </div>
    </nav>
  );
}
