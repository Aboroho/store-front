import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiOk } from '@/lib/api/responses';
import { sendTrackingEvents } from '@/lib/bms/endpoints';
import { getServerEnv } from '@/lib/bms/env';
import { getConsent } from '@/lib/session/consent';
import { getAnalyticsConfig } from '@/lib/analytics/server';
import type { TrackingEventInput } from '@/lib/bms/types';

export const dynamic = 'force-dynamic';

/**
 * Browser analytics proxy.
 *
 * `Purchase`, customer identifiers and order identifiers are rejected here by schema:
 * they can only ever be produced server-side by BMS after an order is created. Events
 * are dropped unless the shopper granted analytics consent.
 */
const schema = z
  .object({
    event_name: z.enum([
      'PageView',
      'ViewContent',
      'Search',
      'AddToCart',
      'RemoveFromCart',
      'ViewCart',
      'InitiateCheckout',
      'AddShippingInfo',
      'Login',
      'Lead',
      'CompleteRegistration',
    ]),
    event_id: z.string().min(1).max(160),
    path: z.string().max(500).optional(),
    content_ids: z.array(z.string().min(1).max(120)).max(50).optional(),
    content_name: z.string().max(200).optional(),
    content_type: z.string().max(40).optional(),
    value: z
      .string()
      .regex(/^\d{1,10}(\.\d{1,2})?$/)
      .optional(),
    currency: z.literal('BDT').optional(),
    search_string: z.string().max(200).optional(),
  })
  .strict();

function sanitizePath(path: string | undefined): string {
  if (!path) return '/';
  try {
    const url = new URL(path, 'https://placeholder.invalid');
    return url.pathname.replace(/\/{2,}/g, '/').slice(0, 300) || '/';
  } catch {
    return '/';
  }
}

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'tracking.event', limit: 120 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  const consent = await getConsent();
  if (!consent || consent.analytics !== 'granted') {
    // Accepted but not forwarded: the shopper has not consented.
    return apiOk({ forwarded: 0, reason: 'CONSENT_REQUIRED' });
  }

  const config = await getAnalyticsConfig();
  const platforms: Array<'meta' | 'google' | 'tiktok'> = [];
  if (config.metaPixelId) platforms.push('meta');
  if (config.googleMeasurementId) platforms.push('google');
  if (config.tiktokPixelId) platforms.push('tiktok');
  if (platforms.length === 0) return apiOk({ forwarded: 0, reason: 'NO_PLATFORMS' });

  const env = getServerEnv();
  const pageUrl = `${env.siteUrl}${sanitizePath(parsed.data.path)}`;
  const eventTime = Math.floor(Date.now() / 1000);

  const events: TrackingEventInput[] = platforms.map((platform) => ({
    platform,
    event_name: parsed.data.event_name,
    event_id: parsed.data.event_id,
    event_time: eventTime,
    page_url: pageUrl,
    currency: 'BDT',
    ...(parsed.data.content_ids ? { content_ids: parsed.data.content_ids.slice(0, 50) } : {}),
    ...(parsed.data.content_name ? { content_name: parsed.data.content_name } : {}),
    ...(parsed.data.content_type ? { content_type: parsed.data.content_type } : {}),
    ...(parsed.data.value ? { value: parsed.data.value } : {}),
    ...(parsed.data.search_string ? { search_string: parsed.data.search_string } : {}),
  }));

  const results = await Promise.allSettled(
    // One batch call keeps the fan-out to BMS predictable and cheap.
    [sendTrackingEvents(events)],
  );
  const forwarded = results.filter((result) => result.status === 'fulfilled').length;

  if (results.some((result) => result.status === 'rejected')) {
    console.warn(
      JSON.stringify({ level: 'warn', scope: 'tracking', code: 'TRACKING_FORWARD_FAILED' }),
    );
  }

  return apiOk({ forwarded: forwarded > 0 ? events.length : 0 });
}
