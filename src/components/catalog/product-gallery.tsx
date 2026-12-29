'use client';

import { useCallback, useEffect, useRef } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils/cn';
import type { ProductImageView } from '@/features/catalog/types';

/**
 * Product gallery.
 *
 * Mobile (primary): a native scroll-snap carousel — swipe with the thumb, no carousel
 * library — with an indicator row that is both a progress display *and* a control.
 * Desktop: one large image plus a thumbnail rail.
 *
 * The selected index is owned by the parent (`ProductView`) so a variant choice, a
 * swipe, a dot tap and a thumbnail click all move the same state; the track scrolls
 * to the index whenever it changes from outside.
 */
export function ProductGallery({
  images,
  title,
  activeIndex,
  onSelect,
}: {
  images: ProductImageView[];
  title: string;
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const index = Math.min(Math.max(activeIndex, 0), Math.max(images.length - 1, 0));

  const scrollToIndex = useCallback((next: number) => {
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[next] as HTMLElement | undefined;
    if (!target) return;
    if (Math.abs(track.scrollLeft - target.offsetLeft) > 8) {
      track.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
    }
  }, []);

  // Keep the swipe track in step when the index changes from outside the carousel.
  useEffect(() => {
    scrollToIndex(index);
  }, [index, scrollToIndex]);

  const select = (next: number) => {
    if (next < 0 || next >= images.length) return;
    onSelect(next);
  };

  if (images.length === 0) {
    return (
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted">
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
    <div>
      {/* Mobile: swipeable track + indicator controls */}
      <div className="md:hidden">
        <div
          ref={trackRef}
          onScroll={(event) => {
            const track = event.currentTarget;
            if (track.clientWidth === 0) return;
            const next = Math.round(track.scrollLeft / track.clientWidth);
            if (next !== index && next >= 0 && next < images.length) onSelect(next);
          }}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
          role="group"
          aria-roledescription="carousel"
          aria-label={`${title} images`}
        >
          {images.map((image, position) => (
            <div
              key={`${image.url}-slide-${position}`}
              className="relative aspect-[4/5] w-full shrink-0 snap-center bg-muted"
              aria-roledescription="slide"
              aria-label={`Image ${position + 1} of ${images.length}`}
            >
              <Image
                src={image.url}
                alt={image.alt || `${title} — image ${position + 1}`}
                fill
                priority={position === 0}
                sizes="100vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        {images.length > 1 ? (
          <div className="mt-3 flex items-center justify-center gap-1">
            {images.map((image, position) => (
              <button
                key={`dot-${image.url}-${position}`}
                type="button"
                onClick={() => {
                  select(position);
                  scrollToIndex(position);
                }}
                aria-label={`Show image ${position + 1}`}
                aria-current={position === index ? 'true' : undefined}
                className="inline-flex h-9 w-5 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-[3px] rounded-full transition-all duration-300',
                    position === index ? 'w-5 bg-primary' : 'w-2.5 bg-line-strong',
                  )}
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Desktop: main image + thumbnail rail */}
      <div className="hidden md:flex md:gap-4">
        <div className="hidden w-[4.5rem] shrink-0 flex-col gap-2 lg:flex">
          {images.slice(0, 7).map((image, position) => (
            <button
              key={`thumb-${image.url}-${position}`}
              type="button"
              onClick={() => select(position)}
              aria-label={`Show image ${position + 1} of ${images.length}`}
              aria-current={position === index ? 'true' : undefined}
              className={cn(
                'relative aspect-[4/5] w-full overflow-hidden border transition-colors',
                position === index
                  ? 'border-primary'
                  : 'border-transparent hover:border-line-strong',
              )}
            >
              <Image src={image.url} alt="" fill sizes="72px" className="object-cover" />
            </button>
          ))}
        </div>

        <div className="relative min-w-0 flex-1 overflow-hidden bg-muted">
          <div className="relative aspect-[4/5]">
            <Image
              key={images[index]?.url}
              src={images[index]?.url ?? images[0]!.url}
              alt={images[index]?.alt || title}
              fill
              priority={index === 0}
              sizes="(min-width: 1024px) 42vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
