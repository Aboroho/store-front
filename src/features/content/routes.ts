import 'server-only';
import type { Metadata } from 'next';
import { CONTENT_ROUTES, type ContentRouteKey } from '@/config/content-routes';
import { getCmsPage } from './service';
import { getSite } from '@/lib/site';
import { buildPageMetadata } from '@/lib/seo/metadata';

/**
 * Loads a CMS page for one of the storefront's friendly content routes.
 * If BMS is unreachable the page still renders its heading and contact details.
 */
export async function loadContentRoute(key: ContentRouteKey) {
  const route = CONTENT_ROUTES[key];
  const [site, page] = await Promise.all([getSite(), getCmsPage(route.bmsSlug)]);
  return { site, page, route };
}

export async function contentRouteMetadata(key: ContentRouteKey): Promise<Metadata> {
  const { site, page, route } = await loadContentRoute(key);
  return buildPageMetadata({
    title: page?.seoTitle ?? page?.title ?? route.title,
    description: page?.seoDescription ?? undefined,
    path: route.path,
    siteName: site.name,
  });
}
