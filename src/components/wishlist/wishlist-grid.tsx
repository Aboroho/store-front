'use client';

import { useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { Price } from '@/components/ui/price';
import type { WishlistItemView } from '@/features/wishlist/types';

/** Saved pieces. Removing a card disappears immediately; BMS remains the source of truth. */
export function WishlistGrid({ items }: { items: WishlistItemView[] }) {
  const [visible, setVisible] = useState(items);

  if (visible.length === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        description="Tap the heart on any piece to keep it here for later."
        action={
          <Button asChild>
            <Link href="/products">Browse the collection</Link>
          </Button>
        }
      />
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6">
      {visible.map((item) => (
        <li key={item.productId} className="group relative">
          <button
            type="button"
            onClick={() => setVisible((current) => current.filter((row) => row.productId !== item.productId))}
            className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm transition-colors hover:text-danger"
            aria-label={`Remove ${item.title} from your wishlist`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <Link href={item.slug ? `/products/${item.slug}` : '/products'} className="block">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[3px] bg-muted">
              {item.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  loading="lazy"
                  decoding="async"
                />
              ) : null}
              {item.inStock === false ? (
                <span className="absolute bottom-2 left-2 rounded-[2px] bg-ink/80 px-2 py-0.5 text-[0.6875rem] uppercase tracking-[0.1em] text-white">
                  Sold out
                </span>
              ) : null}
            </div>
            <h2 className="mt-3 text-[0.9375rem] leading-snug text-ink transition-colors group-hover:text-primary">
              {item.title}
            </h2>
            {item.priceFrom ? (
              <Price value={item.priceFrom} className="mt-1 text-[0.875rem] text-ink-soft" />
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
