import 'server-only';
import { listProducts } from '@/lib/bms/endpoints';

/**
 * Collects product sitemap entries efficiently.
 *
 * BMS has no sitemap/feed endpoint for products (only a Meta CSV feed that requires a
 * feed token), so the sitemap pages the catalogue API:
 *  - `pageSize=100` (the documented maximum) keeps the number of round-trips low,
 *  - pages after the first are fetched with bounded concurrency instead of serially,
 *  - the number of URLs is capped so one slow BMS instance cannot make `/sitemap.xml`
 *    unbounded, and the cap is reported in `truncated`.
 */

const PAGE_SIZE = 100;
const CONCURRENCY = 3;
export const MAX_PRODUCT_URLS = 5000;

export interface ProductSitemapEntry {
  slug: string;
}

export interface ProductSitemapCollection {
  entries: ProductSitemapEntry[];
  truncated: boolean;
  pagesFetched: number;
}

export async function collectProductSitemapEntries(
  maxUrls: number = MAX_PRODUCT_URLS,
): Promise<ProductSitemapCollection> {
  const maxPages = Math.max(1, Math.ceil(maxUrls / PAGE_SIZE));

  let firstPage;
  try {
    firstPage = await listProducts({ sort: 'newest', page: 1, pageSize: PAGE_SIZE });
  } catch {
    // A sitemap must never throw: an unreachable BMS yields the static routes only.
    return { entries: [], truncated: false, pagesFetched: 0 };
  }

  const totalPages = Math.min(firstPage.pagination.totalPages || 1, maxPages);
  const truncated = firstPage.pagination.totalPages > maxPages;
  const pages: Array<{ slugs: string[] }> = [
    { slugs: firstPage.products.map((product) => product.slug) },
  ];

  let nextPage = 2;
  const worker = async (): Promise<void> => {
    for (;;) {
      const page = nextPage;
      nextPage += 1;
      if (page > totalPages) return;
      try {
        const response = await listProducts({ sort: 'newest', page, pageSize: PAGE_SIZE });
        pages.push({ slugs: response.products.map((product) => product.slug) });
      } catch {
        // Skip the page: partial coverage is better than a failed sitemap.
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, Math.max(0, totalPages - 1)) }, worker),
  );

  const seen = new Set<string>();
  const entries: ProductSitemapEntry[] = [];
  for (const page of pages) {
    for (const slug of page.slugs) {
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      entries.push({ slug });
      if (entries.length >= maxUrls) break;
    }
    if (entries.length >= maxUrls) break;
  }

  return { entries, truncated, pagesFetched: pages.length };
}
