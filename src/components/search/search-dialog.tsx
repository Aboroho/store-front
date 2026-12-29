'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Search, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/feedback';
import { apiFetch } from '@/lib/api/client';
import { useAnalytics } from '@/components/analytics/analytics-provider';
import { cn } from '@/lib/utils/cn';
import { formatMoney } from '@/lib/utils/money';

interface Suggestion {
  label: string;
  slug?: string;
  imageUrl?: string;
  kind: 'product' | 'term';
}

/**
 * Mobile-first search experience: debounced autocomplete (250 ms), stale response
 * cancellation, full keyboard support and no shared caching of personal queries.
 */
export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { track } = useAnalytics();


  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    abortRef.current?.abort();

    // Everything below runs inside the debounce callback, so state only changes in
    // response to a timer or a network result — never synchronously during an effect.
    const timer = setTimeout(async () => {
      if (trimmed.length < 2) {
        setSuggestions([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const data = await apiFetch<{ suggestions: Suggestion[] }>(
          `/api/search/suggestions?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        setSuggestions(data.suggestions ?? []);
      } catch (error) {
        if ((error as Error).name !== 'AbortError') setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, trimmed.length < 2 ? 0 : 220);

    return () => clearTimeout(timer);
  }, [query]);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) {
        setQuery('');
        setSuggestions([]);
        setActiveIndex(-1);
        setLoading(false);
      }
      onOpenChange(next);
    },
    [onOpenChange],
  );

  const goToResults = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      track('Search', { search_string: trimmed, path: '/search' });
      handleOpenChange(false);
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    },
    [handleOpenChange, router, track],
  );

  const items = useMemo(() => suggestions, [suggestions]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, -1));
    } else if (event.key === 'Enter') {
      const active = items[activeIndex];
      if (active && activeIndex >= 0) {
        event.preventDefault();
        handleOpenChange(false);
        if (active.kind === 'product' && active.slug) {
          router.push(`/products/${active.slug}`);
        } else {
          goToResults(active.label);
        }
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent variant="center" className="top-[12vh] translate-y-0 p-0 md:top-[16vh]">
        <DialogTitle className="sr-only">Search Tasnim</DialogTitle>
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(-1);
            }}
            onKeyDown={onKeyDown}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Search shoes, bags, styles…"
            aria-label="Search products"
            aria-controls="search-suggestions"
            aria-activedescendant={activeIndex >= 0 ? `suggestion-${activeIndex}` : undefined}
            className="h-10 w-full bg-transparent text-[0.9375rem] text-ink placeholder:text-ink-soft/70 focus:outline-none"
          />
          {loading ? <Spinner className="text-ink-soft" /> : null}
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-full p-1.5 text-ink-soft hover:bg-muted hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div id="search-suggestions" role="listbox" aria-label="Search suggestions" className="max-h-[55vh] overflow-y-auto py-2">
          {items.length === 0 && query.trim().length >= 2 && !loading ? (
            <p className="px-4 py-6 text-sm text-ink-soft">
              No matches yet — press enter to search all products.
            </p>
          ) : null}

          {items.map((item, index) => (
            <button
              key={`${item.kind}-${item.label}-${index}`}
              id={`suggestion-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              type="button"
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => {
                handleOpenChange(false);
                if (item.kind === 'product' && item.slug) router.push(`/products/${item.slug}`);
                else goToResults(item.label);
              }}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors',
                index === activeIndex ? 'bg-muted' : 'hover:bg-muted/60',
              )}
            >
              {item.imageUrl ? (
                <Image
                  src={item.imageUrl}
                  alt=""
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-[2px] object-cover"
                />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-muted text-ink-soft">
                  <Search className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
              <span className="flex-1 text-sm text-ink">{item.label}</span>
            </button>
          ))}

          {query.trim().length >= 2 ? (
            <button
              type="button"
              onClick={() => goToResults(query)}
              className="mt-1 flex w-full items-center gap-2 border-t border-line px-4 py-3 text-left text-sm font-medium text-primary hover:bg-primary-soft"
            >
              Search for “{query.trim()}”
            </button>
          ) : (
            <div className="px-4 py-3 text-[0.8125rem] leading-relaxed text-ink-soft">
              Try “heels”, “tote” or “sling bag”.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SearchTrigger({
  className,
  label = 'Search',
}: {
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex items-center gap-2 text-ink transition-colors hover:text-primary',
          className,
        )}
        aria-label={label}
      >
        <Search className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
        <span className="hidden text-sm md:inline">{label}</span>
      </button>
      <SearchDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export { formatMoney };
