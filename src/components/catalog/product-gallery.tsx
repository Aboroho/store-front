'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils/cn';
import type { ProductImageView } from '@/features/catalog/types';

/**
 * Mobile-first gallery: a native scroll-snap carousel on small screens (swipe) and a
 * thumbnail column beside the main image on desktop. No carousel library, no layout
 * shift, and the first image is the LCP element.
 */
export function ProductGallery({
  images,
  title,
  activeIndex,
  onSelect,
}: {
  images: ProductImageView[];
  title: string;
  /** Optional controlled index (variant selection can swap the visible image). */
  activeIndex?: number;
  onSelect?: (index: number) => void;
}) {
  const [internalIndex, setInternalIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const index = activeIndex ?? internalIndex;

  const setIndex = (next: number) => {
    setInternalIndex(next);
    onSelect?.(next);
  };

  useEffect(() => {
    if (activeIndex === undefined) return;
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[activeIndex] as HTMLElement | undefined;
    if (target && Math.abs(track.scrollLeft - target.offsetLeft) > 8) {
      track.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
    }
  }, [activeIndex]);

  if (images.length === 0) {
    return (
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[3px] bg-muted">
        <Image
          src="/images/product-placeholder.svg"
          alt={title}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-contain p-10"
        />
      </div>
    );
  }

  return (
    <div className="md:flex md:gap-4">
      <div className="hidden w-16 shrink-0 flex-col gap-2 md:flex">
        {images.slice(0, 6).map((image, position) => (
          <button
            key={`${image.url}-${position}`}
            type="button"
            onClick={() => setIndex(position)}
            aria-label={`View image ${position + 1} of ${images.length}`}
            aria-current={position === index ? 'true' : undefined}
            className={cn(
              'relative aspect-[4/5] w-full overflow-hidden rounded-[2px] border transition-colors',
              position === index ? 'border-primary' : 'border-transparent hover:border-line-strong',
            )}
          >
            <Image src={image.url} alt="" fill sizes="64px" className="object-cover" />
          </button>
        ))}
      </div>

      <div className="relative min-w-0 flex-1">
        <div
          ref={trackRef}
          onScroll={(event) => {
            const track = event.currentTarget;
            const width = track.clientWidth;
            if (width === 0) return;
            const next = Math.round(track.scrollLeft / width);
            if (next !== index) setInternalIndex(next);
          }}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth md:block md:overflow-visible"
          role="group"
          aria-label={`${title} images`}
        >
          {images.map((image, position) => (
            <div
              key={`${image.url}-slide-${position}`}
              className="relative aspect-[4/5] w-full shrink-0 snap-center bg-muted md:aspect-[4/5]"
            >
              <Image
                src={image.url}
                alt={image.alt || title}
                fill
                priority={position === 0}
                sizes="(min-width: 1024px) 46vw, 100vw"
                className={cn('object-cover', position !== index && 'md:hidden')}
              />
            </div>
          ))}
        </div>

        {images.length > 1 ? (
          <div className="mt-2.5 flex items-center justify-center gap-1.5 md:hidden" aria-hidden="true">
            {images.map((image, position) => (
              <span
                key={`dot-${image.url}-${position}`}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  position === index ? 'w-4 bg-primary' : 'w-1.5 bg-line-strong',
                )}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
