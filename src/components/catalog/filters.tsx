'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import type { CatalogueFilters, ProductSort } from '@/features/catalog/types';

const SORT_OPTIONS: Array<{ value: ProductSort; label: string }> = [
  { value: 'featured', label: 'Editor’s pick' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'title', label: 'Alphabetical' },
];

export function SortSelect({
  value,
  basePath,
  params,
}: {
  value: ProductSort;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const router = useRouter();

  const onChange = (next: string) => {
    const search = new URLSearchParams();
    for (const [key, entry] of Object.entries({ ...params, sort: next })) {
      if (!entry) continue;
      if (key === 'sort' && entry === 'featured') continue;
      if (key === 'page') continue;
      search.set(key, entry);
    }
    const query = search.toString();
    router.push(query ? `${basePath}?${query}` : basePath);
  };

  return (
    <label className="flex items-center gap-2 text-[0.8125rem] text-ink-soft">
      <span className="hidden sm:inline">Sort</span>
      <Select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 min-w-[10.5rem] pl-2.5 text-[0.8125rem]"
        aria-label="Sort products"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

export function FilterSheet({
  filters,
  activeCount,
  children,
}: {
  filters: CatalogueFilters;
  activeCount: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="lg:hidden"
        aria-haspopup="dialog"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        Filters
        {activeCount > 0 ? (
          <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-semibold text-white">
            {activeCount}
          </span>
        ) : null}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent variant="sheet" aria-describedby={undefined}>
          <div className="mb-4 flex items-center justify-between">
            <DialogTitle className="font-display text-xl">Filter</DialogTitle>
          </div>
          <div onClick={() => setOpen(false)}>{children}</div>
          <div className="mt-5 flex gap-2 border-t border-line pt-4">
            <Button asChild variant="outline" block>
              <a href={filters.q ? `/products?q=${encodeURIComponent(filters.q)}` : '/products'}>
                Clear all
              </a>
            </Button>
            <Button block onClick={() => setOpen(false)}>
              Show results
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
