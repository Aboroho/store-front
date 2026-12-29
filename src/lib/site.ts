import 'server-only';
import { getSiteConfig } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import { BRAND } from '@/config/brand';

/**
 * Site configuration accessor.
 *
 * Branding, contact details, SEO defaults and the COD / guest-checkout switches come
 * from `GET /site` in BMS. If BMS is unreachable we degrade to brand defaults so the
 * storefront still renders a coherent shell (it never invents checkout capability —
 * `codEnabled` and `guestCheckoutEnabled` fall back to `false`/`true` and the
 * checkout order path re-checks BMS before creating an order).
 */

export interface SiteIdentity {
  name: string;
  tagline: string;
  slug?: string;
  logoUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  currency: string;
  codEnabled: boolean;
  guestCheckoutEnabled: boolean;
  seoTitle: string;
  seoDescription: string;
  publicBaseUrl?: string;
  tracking: { metaPixelId?: string; googleMeasurementId?: string; tiktokPixelId?: string };
}

export const FALLBACK_SITE: SiteIdentity = {
  name: BRAND.name,
  tagline: BRAND.tagline,
  currency: BRAND.currency,
  codEnabled: false,
  guestCheckoutEnabled: true,
  seoTitle: `${BRAND.name} — ${BRAND.tagline}`,
  seoDescription: BRAND.description,
  tracking: {},
};

export async function getSite(): Promise<SiteIdentity> {
  try {
    const site = await getSiteConfig();
    return {
      name: site.name?.trim() || BRAND.name,
      tagline: BRAND.tagline,
      slug: site.slug,
      logoUrl: site.logoUrl ?? undefined,
      contactEmail: site.contactEmail ?? BRAND.fallbackContact.email,
      contactPhone: site.contactPhone ?? undefined,
      currency: site.currency || BRAND.currency,
      codEnabled: site.codEnabled === true,
      guestCheckoutEnabled: site.guestCheckoutEnabled !== false,
      seoTitle: site.seoTitle?.trim() || `${site.name} — ${BRAND.tagline}`,
      seoDescription: site.seoDescription?.trim() || BRAND.description,
      publicBaseUrl: site.publicBaseUrl ?? undefined,
      tracking: {
        metaPixelId: site.tracking?.metaPixelId ?? undefined,
        googleMeasurementId: site.tracking?.googleMeasurementId ?? undefined,
        tiktokPixelId: site.tracking?.tiktokPixelId ?? undefined,
      },
    };
  } catch (error) {
    if (!isBmsError(error)) throw error;
    console.error(
      JSON.stringify({ level: 'error', scope: 'site', code: 'SITE_CONFIG_UNAVAILABLE' }),
    );
    return FALLBACK_SITE;
  }
}
