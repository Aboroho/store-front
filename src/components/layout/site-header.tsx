'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Menu, ShoppingBag, User } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { SearchTrigger } from '@/components/search/search-dialog';
import { Wordmark } from './wordmark';
import { useCartUi } from '@/lib/ui/cart-store';
import { cn } from '@/lib/utils/cn';
import { PRIMARY_NAV } from '@/config/brand';

export interface HeaderCategory {
  name: string;
  slug: string;
}

interface SiteHeaderProps {
  siteName: string;
  logoUrl?: string;
  codEnabled: boolean;
  categories: HeaderCategory[];
  cartCount: number;
  customerName?: string;
  contactPhone?: string;
}

export function SiteHeader({
  siteName,
  logoUrl,
  codEnabled,
  categories,
  cartCount,
  customerName,
  contactPhone,
}: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const count = useCartUi((state) => state.count);
  const setCount = useCartUi((state) => state.setCount);

  useEffect(() => {
    setCount(cartCount);
  }, [cartCount, setCount]);

  const navItems = PRIMARY_NAV;

  return (
    <>
      {codEnabled ? (
        <div className="bg-primary text-white">
          <p className="container-page flex items-center justify-center gap-2 py-1.5 text-center text-[0.6875rem] font-medium uppercase tracking-[0.16em]">
            Cash on delivery across Bangladesh
            <span aria-hidden="true" className="hidden h-1 w-1 rounded-full bg-white/40 sm:inline-block" />
            <span className="hidden sm:inline">Easy exchange within 7 days</span>
          </p>
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-line bg-cream/92 backdrop-blur-md supports-[backdrop-filter]:bg-cream/80">
        <div className="container-page flex h-14 items-center justify-between gap-2 md:h-[4.5rem]">
          <div className="flex items-center gap-2 md:gap-7">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted md:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="md:hidden">
              <Wordmark name={siteName} logoUrl={logoUrl} size="sm" />
            </div>

            <div className="hidden md:block">
              <Wordmark name={siteName} logoUrl={logoUrl} />
            </div>

            <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'link-underline text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink transition-colors hover:text-primary',
                    pathname === item.href && 'text-primary',
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1 md:gap-4">
            <SearchTrigger className="h-10 w-10 justify-center rounded-full hover:bg-muted md:h-auto md:w-auto md:rounded-none" />

            <Link
              href="/wishlist"
              className="hidden h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted hover:text-primary md:inline-flex"
              aria-label="Wishlist"
            >
              <Heart className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
            </Link>

            <Link
              href="/account"
              className="hidden items-center gap-2 text-ink transition-colors hover:text-primary md:inline-flex"
            >
              <User className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
              <span className="max-w-[7rem] truncate text-sm">
                {customerName ? customerName.split(' ')[0] : 'Account'}
              </span>
            </Link>

            <Link
              href="/cart"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted hover:text-primary"
              aria-label={count > 0 ? `Cart, ${count} items` : 'Cart'}
            >
              <ShoppingBag className="h-[1.2rem] w-[1.2rem]" aria-hidden="true" />
              {count > 0 ? (
                <span className="absolute -right-0.5 top-1 inline-flex min-w-[1.125rem] items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-semibold leading-[1.125rem] text-white">
                  {count > 99 ? '99+' : count}
                </span>
              ) : null}
            </Link>
          </div>
        </div>
      </header>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent
          variant="sheet"
          className="h-[100dvh] max-h-[100dvh] rounded-none border-0 p-0 md:hidden"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <Wordmark name={siteName} logoUrl={logoUrl} size="sm" />
            <span className="text-[0.6875rem] uppercase tracking-[0.2em] text-ink-soft">Menu</span>
          </div>

          <nav aria-label="Mobile" className="px-2 py-3">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-[4px] px-3 py-3 text-[1.0625rem] text-ink transition-colors hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {categories.length > 0 ? (
            <div className="border-t border-line px-2 py-3">
              <p className="px-3 pb-1 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink-soft">
                Shop by category
              </p>
              {categories.map((category) => (
                <Link
                  key={category.slug}
                  href={`/categories/${category.slug}`}
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-[4px] px-3 py-2.5 text-[0.9375rem] text-ink transition-colors hover:bg-muted"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="mt-2 border-t border-line px-2 py-3">
            {[
              { href: '/track-order', label: 'Track your order' },
              { href: '/account', label: customerName ? 'My account' : 'Sign in / Register' },
              { href: '/wishlist', label: 'Wishlist' },
              { href: '/contact', label: 'Contact us' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-[4px] px-3 py-2.5 text-[0.9375rem] text-ink transition-colors hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {contactPhone ? (
            <div className="mt-auto px-4 py-5 text-[0.8125rem] text-ink-soft">
              Need help?{' '}
              <a href={`tel:${contactPhone}`} className="font-medium text-primary">
                {contactPhone}
              </a>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
