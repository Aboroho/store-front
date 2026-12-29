import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { WishlistButton } from '@/components/wishlist/wishlist-button';
import type { ProductCardView } from '@/features/catalog/types';
import { formatMoney } from '@/lib/utils/money';
import { cn } from '@/lib/utils/cn';

export function ProductCard({
  product,
  priority = false,
  sizes = '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw',
  saved = false,
  prefetch = false,
  className,
}: {
  product: ProductCardView;
  priority?: boolean;
  sizes?: string;
  saved?: boolean;
  /** Prefetch only for a small number of likely destinations. */
  prefetch?: boolean;
  className?: string;
}) {
  return (
    <article className={cn('group relative flex flex-col', className)}>
      <div className="relative overflow-hidden rounded-[3px] bg-muted">
        <Link
          href={`/products/${product.slug}`}
          prefetch={prefetch}
          className="block focus-visible:outline-offset-4"
          aria-label={`${product.title}${product.priceFrom ? ` — ${formatMoney(product.priceFrom)}` : ''}`}
        >
          <div className="relative aspect-[4/5] w-full">
            <Image
              src={product.imageUrl ?? '/images/product-placeholder.svg'}
              alt={product.imageAlt}
              fill
              sizes={sizes}
              priority={priority}
              loading={priority ? undefined : 'lazy'}
              className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.035]"
              placeholder={product.imageUrl ? 'empty' : 'blur'}
              blurDataURL="data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='5'%3E%3Crect width='4' height='5' fill='%23F5F0F1'/%3E%3C/svg%3E"
            />
          </div>
        </Link>

        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            {product.discountPercent ? <Badge tone="sale">-{product.discountPercent}%</Badge> : null}
            {!product.inStock ? <Badge tone="neutral">Sold out</Badge> : null}
          </div>
          <div className="pointer-events-auto">
            <WishlistButton productId={product.id} initialSaved={saved} />
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-1 flex-col">
        {product.category ? (
          <p className="text-[0.625rem] uppercase tracking-[0.16em] text-ink-soft">{product.category}</p>
        ) : null}
        <h3 className="mt-0.5 text-[0.9375rem] font-normal leading-snug text-ink">
          <Link href={`/products/${product.slug}`} className="transition-colors hover:text-primary">
            {product.title}
          </Link>
        </h3>
        <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
          <span className="text-[0.9375rem] font-medium tabular-nums text-ink">
            {formatMoney(product.priceFrom)}
          </span>
          {product.compareAtPrice ? (
            <span className="text-[0.8125rem] tabular-nums text-ink-soft line-through">
              {formatMoney(product.compareAtPrice)}
            </span>
          ) : null}
        </div>
        {product.variantCount > 1 ? (
          <p className="mt-1 text-[0.75rem] text-ink-soft">{product.variantCount} options</p>
        ) : null}
      </div>
    </article>
  );
}
