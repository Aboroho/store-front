/**
 * Storefront URLs for CMS content. The friendly path is the canonical address; the
 * BMS slug is only used to fetch the page. Anything published in BMS without a
 * dedicated route still renders at `/pages/<slug>`.
 */
export const CONTENT_ROUTES = {
  about: {
    bmsSlug: 'about-us',
    path: '/about',
    title: 'Our story',
    eyebrow: 'Tasnim',
  },
  contact: {
    bmsSlug: 'contact',
    path: '/contact',
    title: 'Contact us',
    eyebrow: 'Help',
  },
  'shipping-policy': {
    bmsSlug: 'shipping-policy',
    path: '/shipping-policy',
    title: 'Shipping policy',
    eyebrow: 'Policies',
  },
  'return-and-exchange': {
    bmsSlug: 'return-and-exchange',
    path: '/return-and-exchange',
    title: 'Returns & exchange',
    eyebrow: 'Policies',
  },
  'privacy-policy': {
    bmsSlug: 'privacy-policy',
    path: '/privacy-policy',
    title: 'Privacy policy',
    eyebrow: 'Policies',
  },
  'terms-and-conditions': {
    bmsSlug: 'terms-and-conditions',
    path: '/terms-and-conditions',
    title: 'Terms & conditions',
    eyebrow: 'Policies',
  },
} as const;

export type ContentRouteKey = keyof typeof CONTENT_ROUTES;

export const CONTENT_ROUTE_KEYS = Object.keys(CONTENT_ROUTES) as ContentRouteKey[];

/** Map a raw BMS slug back to its canonical storefront path, when one exists. */
export function canonicalPathForSlug(slug: string): string | null {
  const match = CONTENT_ROUTE_KEYS.find((key) => CONTENT_ROUTES[key].bmsSlug === slug);
  return match ? CONTENT_ROUTES[match].path : null;
}
