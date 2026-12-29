'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Home, Search, ShoppingBag, User } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useCartUi } from '@/lib/ui/cart-store';

const TABS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/products', label: 'Shop', icon: ShoppingBag },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/wishlist', label: 'Saved', icon: Heart },
  { href: '/account', label: 'Account', icon: User },
] as const;

/**
 * Mobile bottom navigation. Hidden on the checkout flow, where the primary action is
 * the place-order button, and on tablet/desktop where the header navigation applies.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const count = useCartUi((state) => state.count);

  if (pathname.startsWith('/checkout') || pathname.startsWith('/account/login') || pathname.startsWith('/account/register')) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((tab) => {
          const active =
            tab.href === '/' ? pathname === '/' : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-[var(--bottom-nav-height)] flex-col items-center justify-center gap-0.5 text-[0.625rem] font-medium tracking-wide transition-colors',
                  active ? 'text-primary' : 'text-ink-soft hover:text-ink',
                )}
              >
                <span className="relative">
                  <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
                  {tab.href === '/products' && count > 0 ? (
                    <span className="absolute -right-2 -top-1.5 inline-flex min-w-[1rem] items-center justify-center rounded-full bg-primary px-1 text-[0.5625rem] font-semibold leading-4 text-white">
                      {count > 9 ? '9+' : count}
                    </span>
                  ) : null}
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
