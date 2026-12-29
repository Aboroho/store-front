import type { MetadataRoute } from 'next';
import { listCategories } from '@/lib/bms/endpoints';
import { getCatalogue } from '@/features/catalog/service';
import { getPublishedPages } from '@/features/content/service';
import { canonicalPathForSlug, CONTENT_ROUTE_KEYS, CONTENT_ROUTES } from '@/config/content-routes';
import { absoluteUrl } from '@/lib/seo/metadata';

export const revalidate = 3600;

const MAX_PRODUCTS = 2000;

/**
 * Sitemap. Only public, indexable pages are listed: no cart, checkout, account,
 * wishlist, tracking or search URLs. Product and category slugs come from BMS.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/products'), lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/categories'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/track-order'), lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    ...CONTENT_ROUTE_KEYS.map((key) => ({
      url: absoluteUrl(CONTENT_ROUTES[key].path),
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];

  const [categories, products, pages] = await Promise.all([
    listCategories().catch(() => ({ categories: [] })),
    (async () => {
      const collected: string[] = [];
      let page = 1;
      while (collected.length < MAX_PRODUCTS) {
        const data = await getCatalogue({ page, sort: 'newest' }).catch(() => null);
        if (!data || data.products.length === 0) break;
        collected.push(...data.products.map((product) => product.slug));
        if (page >= data.pagination.totalPages) break;
        page += 1;
      }
      return collected;
    })(),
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
    ...products.map((slug) => ({
      url: absoluteUrl(`/products/${slug}`),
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
