import type { Metadata } from 'next';
import { CmsPage } from '@/components/content/cms-page';
import { contentRouteMetadata, loadContentRoute } from '@/features/content/routes';

export const revalidate = 600;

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
