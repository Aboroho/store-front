'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag, User } from 'lucide-react';
import type { BannerView } from '@/features/content/types';
import { SearchTrigger } from '@/components/search/search-dialog';
import { Wordmark } from './wordmark';
import { useCartUi } from '@/lib/ui/cart-store';
import { cn } from '@/lib/utils/cn';
import { PRIMARY_NAV } from '@/config/brand';

interface SiteHeaderProps {
  siteName: string;
  logoUrl?: string;
  cartCount: number;
  customerName?: string;
  /** Only rendered when the store published an `ANNOUNCEMENT` banner in the CMS. */
  announcement?: BannerView | null;
}

const DESKTOP_NAV = PRIMARY_NAV;

/**
 * Header.
 *
 * Mobile is the primary target: the bar holds the wordmark, search and the bag, and
 * navigation lives in the fixed bottom tab bar. Nothing is duplicated there, and the
 * wishlist deliberately has no header slot — it lives on account and product cards.
 */
export function SiteHeader({
  siteName,
  logoUrl,
  cartCount,
  customerName,
  announcement,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const count = useCartUi((state) => state.count);
  const setCount = useCartUi((state) => state.setCount);

  useEffect(() => {
    setCount(cartCount);
  }, [cartCount, setCount]);

  const announcementText = announcement?.title?.trim()
    ? announcement.description?.trim()
      ? `${announcement.title} — ${announcement.description}`
      : announcement.title
    : announcement?.description?.trim() || null;

  return (
    <>
      {announcementText ? (
        <div className="bg-primary text-white">
          <p className="container-page py-1.5 text-center text-[0.6875rem] font-medium uppercase tracking-[0.16em]">
            {announcement?.ctaUrl ? (
              <Link href={announcement.ctaUrl} className="transition-opacity hover:opacity-80">
                {announcementText}
              </Link>
            ) : (
              announcementText
            )}
          </p>
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/95 backdrop-blur-md supports-[backdrop-filter]:bg-cream/80">
        <div className="container-page grid h-[3.25rem] grid-cols-[1fr_auto_1fr] items-center md:h-[4.25rem]">
          {/* Mobile: wordmark left, actions right. Desktop: wordmark + nav left. */}
          <div className="flex items-center gap-8">
            <Wordmark name={siteName} logoUrl={logoUrl} size="sm" className="md:hidden" />
            <Wordmark name={siteName} logoUrl={logoUrl} className="hidden md:block" />

            <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
              {DESKTOP_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'link-underline text-[0.75rem] font-medium uppercase tracking-[0.16em] transition-colors hover:text-primary',
                    pathname === item.href ? 'text-primary' : 'text-ink',
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Centre column keeps the wordmark optically centred on mobile. */}
          <span aria-hidden="true" className="md:hidden" />

          <div className="flex items-center justify-end gap-0.5 md:gap-2">
            <SearchTrigger
              className={cn(
                'inline-flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-primary md:h-10 md:w-auto md:gap-2 md:px-0',
              )}
            />

            <Link
              href="/account"
              className="hidden items-center gap-2 px-2 text-ink transition-colors hover:text-primary md:inline-flex"
            >
              <User className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
              <span className="max-w-[7rem] truncate text-[0.8125rem]">
                {customerName ? customerName.split(' ')[0] : 'Account'}
              </span>
            </Link>

            <Link
              href="/cart"
              className="relative inline-flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-primary md:h-10 md:w-10"
              aria-label={count > 0 ? `Bag, ${count} items` : 'Bag'}
            >
              <ShoppingBag className="h-[1.2rem] w-[1.2rem]" aria-hidden="true" />
              {count > 0 ? (
                <span className="absolute right-1.5 top-1.5 inline-flex min-w-[1.05rem] items-center justify-center rounded-full bg-primary px-1 text-[0.5938rem] font-semibold leading-[1.05rem] text-white">
                  {count > 99 ? '99+' : count}
                </span>
              ) : null}
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
