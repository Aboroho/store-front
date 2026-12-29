import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from './product-card';
import { EmptyState } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import type { ProductCardView } from '@/features/catalog/types';
import { cn } from '@/lib/utils/cn';

export function ProductGrid({
  products,
  priorityCount = 0,
  prefetchCount = 0,
  savedIds = [],
  columns = '4',
  className,
}: {
  products: ProductCardView[];
  priorityCount?: number;
  prefetchCount?: number;
  savedIds?: string[];
  columns?: '4' | '3';
  className?: string;
}) {
  const gridClass =
    columns === '3'
      ? 'grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-5 lg:gap-x-6'
      : 'grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-4 lg:gap-x-6';

  return (
    <div className={cn(gridClass, className)}>
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          priority={index < priorityCount}
          prefetch={index < prefetchCount}
          saved={savedIds.includes(product.id)}
        />
      ))}
    </div>
  );
}

export function ProductGridEmpty({
  title = 'Nothing here yet',
  description = 'Try a different filter or explore the full collection.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={
        <Button asChild variant="outline">
          <Link href="/products" className="inline-flex items-center gap-2">
            Browse all products
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      }
    />
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  linkLabel,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
      <div>
        {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
        <h2 className="font-display text-[1.625rem] leading-tight text-ink md:text-[2rem]">{title}</h2>
        {description ? (
          <p className="mt-1.5 max-w-xl text-[0.875rem] leading-relaxed text-ink-soft">{description}</p>
        ) : null}
      </div>
      {href ? (
        <Link
          href={href}
          className="link-underline hidden shrink-0 items-center gap-1.5 pb-1 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink hover:text-primary sm:inline-flex"
        >
          {linkLabel ?? 'View all'}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
