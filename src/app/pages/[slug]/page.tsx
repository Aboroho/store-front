import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CmsPage } from '@/components/content/cms-page';
import { getCmsPage, getPublishedPages } from '@/features/content/service';
import { canonicalPathForSlug } from '@/config/content-routes';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const revalidate = 600;
export const dynamicParams = true;

/** Pre-render whatever BMS already publishes; unknown slugs are rendered on demand. */
export async function generateStaticParams() {
  const pages = await getPublishedPages();
  return pages
    .filter((page) => canonicalPathForSlug(page.slug) === null)
    .map((page) => ({ slug: page.slug }));
}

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
