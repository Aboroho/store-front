'use client';

import { useEffect, useRef } from 'react';
import { useAnalytics } from './analytics-provider';
import type { AnalyticsEventName, AnalyticsPayload } from '@/lib/analytics/types';

/**
 * Fires a single analytics event once per mount. Used for view-type events
 * (ViewContent, ViewCart, InitiateCheckout) that only make sense on page entry.
 * Never used for Purchase — that is server-side only.
 */
export function TrackEvent({
  event,
  payload,
}: {
  event: AnalyticsEventName;
  payload?: AnalyticsPayload;
}) {
  const { track, ready } = useAnalytics();
  const fired = useRef(false);

  useEffect(() => {
    if (!ready || fired.current) return;
    fired.current = true;
    track(event, payload);
  }, [event, payload, ready, track]);

  return null;
}
