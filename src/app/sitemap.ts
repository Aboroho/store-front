import type { MetadataRoute } from 'next';
import { listCategories } from '@/lib/bms/endpoints';
import { getPublishedPages } from '@/features/content/service';
import { canonicalPathForSlug, CONTENT_ROUTE_KEYS, CONTENT_ROUTES } from '@/config/content-routes';
import { absoluteUrl } from '@/lib/site-url';
import { collectProductSitemapEntries, MAX_PRODUCT_URLS } from '@/lib/seo/catalogue-sitemap';

/**
 * Runtime-generated: every `<loc>` is built from the runtime `SITE_URL`, so the sitemap
 * cannot be frozen with a build-time origin. Product/category reads are cached by the
 * BMS cache policies, and product URLs are collected in pages of 100 with bounded
 * concurrency (see `collectProductSitemapEntries`).
 */
export const dynamic = 'force-dynamic';

/**
 * Sitemap. Only public, indexable pages are listed: no cart, checkout, account,
 * wishlist, tracking or search URLs (those are `noindex` and disallowed in robots.txt,
 * so listing them here would contradict the crawl policy).
 *
 * Product coverage comes from `collectProductSitemapEntries`, which pages the BMS
 * catalogue at `pageSize=100` with bounded concurrency and a hard URL cap.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/products'), lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/categories'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    ...CONTENT_ROUTE_KEYS.map((key) => ({
      url: absoluteUrl(CONTENT_ROUTES[key].path),
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];

  const [categories, products, pages] = await Promise.all([
    listCategories().catch(() => ({ categories: [] })),
    collectProductSitemapEntries(MAX_PRODUCT_URLS),
    getPublishedPages().catch(() => []),
  ]);

  return [
    ...staticEntries,
    ...categories.categories.map((category) => ({
      url: absoluteUrl(`/categories/${category.slug}`),
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...products.entries.map((entry) => ({
      url: absoluteUrl(`/products/${entry.slug}`),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...pages
      .filter((page) => canonicalPathForSlug(page.slug) === null)
      .map((page) => ({
        url: absoluteUrl(`/pages/${page.slug}`),
        lastModified: now,
        changeFrequency: 'yearly' as const,
        priority: 0.3,
      })),
  ];
}
