'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, Search, ShoppingBag, User } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useCartUi } from '@/lib/ui/cart-store';

/**
 * Fixed mobile navigation: exactly five destinations — Home, Shop, Search, Bag and
 * Account. The bag count belongs to the Bag tab only (never the Shop tab), the
 * wishlist lives on account and product cards, and every target is a 44px+ tap area.
 */
const TABS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/products', label: 'Shop', icon: LayoutGrid },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/cart', label: 'Bag', icon: ShoppingBag, badge: true },
  { href: '/account', label: 'Account', icon: User },
] as const;

/**
 * Hidden where the fixed bar would cover the primary action: checkout, the
 * confirmation page, and the auth screens.
 */
const HIDDEN_PREFIXES = ['/checkout', '/account/login', '/account/register'];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  if (href === '/products') {
    return (
      pathname === '/products' ||
      pathname.startsWith('/products/') ||
      pathname.startsWith('/categories')
    );
  }
  if (href === '/search') {
    return pathname === '/search' || pathname.startsWith('/search/');
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileTabBar() {
  const pathname = usePathname();
  const count = useCartUi((state) => state.count);

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <nav
      aria-label="Mobile navigation"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md supports-[backdrop-filter]:bg-surface/85 md:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.href);
          const Icon = tab.icon;
          const showBadge = 'badge' in tab && tab.badge && count > 0;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                aria-label={
                  tab.href === '/cart'
                    ? count > 0
                      ? `Bag, ${count} item${count === 1 ? '' : 's'}`
                      : 'Bag'
                    : undefined
                }
                prefetch={tab.href === '/products' || tab.href === '/' ? true : undefined}
                className={cn(
                  'relative flex h-[var(--bottom-nav-height)] flex-col items-center justify-center gap-1 text-[0.625rem] font-medium tracking-[0.04em] transition-colors',
                  active ? 'text-primary' : 'text-ink-soft',
                )}
              >
                <span className="relative">
                  <Icon
                    className={cn('h-[1.15rem] w-[1.15rem]', active && 'stroke-[2.2]')}
                    aria-hidden="true"
                  />
                  {showBadge ? (
                    <span className="absolute -right-2 -top-1.5 inline-flex min-w-[0.95rem] items-center justify-center rounded-full bg-primary px-[0.2rem] text-[0.5625rem] font-semibold leading-[0.95rem] text-white">
                      {count > 9 ? '9+' : count}
                    </span>
                  ) : null}
                </span>
                {tab.label}
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 top-0 h-[2px] rounded-full bg-primary"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
