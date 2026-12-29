import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site-url';

/**
 * Generated per request: the `Sitemap:` and `Host:` lines are absolute URLs built from
 * the runtime `SITE_URL`, never a build-time constant.
 */
export const dynamic = 'force-dynamic';

/**
 * Robots policy. Crawlers get the catalogue; private flows are disallowed and those
 * pages also send `noindex` headers as defence in depth.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/cart',
          '/checkout',
          '/account',
          '/wishlist',
          '/search',
          '/api/',
          '/track-order',
        ],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: absoluteUrl('/'),
  };
}
