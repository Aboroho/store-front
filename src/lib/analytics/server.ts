import 'server-only';
import { getTrackingConfig } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import { getSite } from '@/lib/site';
import type { AnalyticsConfigView } from './types';

/**
 * Public tracking identifiers.
 *
 * Preferred source: `GET /tracking/config` in BMS. If that call fails we fall back to
 * the public identifiers in `GET /site`. Environment variables are deliberately not
 * used for pixel IDs — they belong to BMS configuration. Provider *secrets* are never
 * returned by either endpoint.
 */
export async function getAnalyticsConfig(): Promise<AnalyticsConfigView> {
  const site = await getSite();

  try {
    const tracking = await getTrackingConfig();
    const config: AnalyticsConfigView = {
      googleMeasurementId: tracking.googleMeasurementId ?? site.tracking.googleMeasurementId,
      metaPixelId: tracking.metaPixelId ?? site.tracking.metaPixelId,
      tiktokPixelId: tracking.tiktokPixelId ?? site.tracking.tiktokPixelId,
      enabled: true,
    };
    return config;
  } catch (error) {
    if (!isBmsError(error)) throw error;
    // Fall back to the site-level identifiers so measurement still works when the
    // dedicated tracking endpoint is unavailable.
    const hasAnyPixel = Boolean(
      site.tracking.googleMeasurementId || site.tracking.metaPixelId || site.tracking.tiktokPixelId,
    );
    return {
      googleMeasurementId: site.tracking.googleMeasurementId,
      metaPixelId: site.tracking.metaPixelId,
      tiktokPixelId: site.tracking.tiktokPixelId,
      enabled: hasAnyPixel,
    };
  }
}
