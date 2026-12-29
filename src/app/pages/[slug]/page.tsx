import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CmsPage } from '@/components/content/cms-page';
import { getCmsPage } from '@/features/content/service';
import { canonicalPathForSlug } from '@/config/content-routes';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

/**
 * Rendered per request.
 *
 * The canonical URL, Open Graph URLs and JSON-LD embedded in this page are absolute and
 * come from the **runtime** `SITE_URL`, so the HTML cannot be frozen at build time
 * (where the deployment's domain is not known). The BMS reads this page performs are
 * cached independently by the cache policy registry, so rendering here is cheap.
 */
export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [site, page] = await Promise.all([getSite(), getCmsPage(slug)]);
  const canonical = canonicalPathForSlug(slug);

  return buildPageMetadata({
    title: page?.seoTitle ?? page?.title ?? 'Page not found',
    description: page?.seoDescription ?? undefined,
    path: canonical ?? `/pages/${slug}`,
    noindex: !page,
    siteName: site.name,
  });
}

export default async function CmsContentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const canonical = canonicalPathForSlug(slug);
  // Policy pages live at friendly URLs; keep a single canonical address for each.
  if (canonical) permanentRedirect(canonical);

  const [page, site] = await Promise.all([getCmsPage(slug), getSite()]);
  if (!page) notFound();

  return (
    <CmsPage page={page} path={`/pages/${slug}`} title={page.title} site={site} />
  );
}
