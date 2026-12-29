import type { Metadata } from 'next';
import { CmsPage } from '@/components/content/cms-page';
import { contentRouteMetadata, loadContentRoute } from '@/features/content/routes';

/**
 * Rendered per request.
 *
 * The canonical URL, Open Graph URLs and JSON-LD embedded in this page are absolute and
 * come from the **runtime** `SITE_URL`, so the HTML cannot be frozen at build time
 * (where the deployment's domain is not known). The BMS reads this page performs are
 * cached independently by the cache policy registry, so rendering here is cheap.
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Promise<Metadata> {
  return contentRouteMetadata('terms-and-conditions');
}

export default async function Page() {
  const { page, route, site } = await loadContentRoute('terms-and-conditions');
  return (
    <CmsPage
      page={page}
      path={route.path}
      eyebrow={route.eyebrow}
      title={route.title}
      site={site}
    />
  );
}
