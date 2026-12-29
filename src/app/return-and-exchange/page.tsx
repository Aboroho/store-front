import type { Metadata } from 'next';
import { CmsPage } from '@/components/content/cms-page';
import { contentRouteMetadata, loadContentRoute } from '@/features/content/routes';

export const revalidate = 600;

export function generateMetadata(): Promise<Metadata> {
  return contentRouteMetadata('return-and-exchange');
}

export default async function Page() {
  const { page, route, site } = await loadContentRoute('return-and-exchange');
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
