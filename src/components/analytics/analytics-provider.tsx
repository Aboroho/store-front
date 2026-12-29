'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import type { AnalyticsConfigView, AnalyticsEventName, AnalyticsPayload } from '@/lib/analytics/types';
import {
  consentServerSnapshot,
  consentSnapshot,
  mountedServerSnapshot,
  mountedSnapshot,
  subscribeConsent,
  subscribeMounted,
  writeConsentCookie,
} from '@/lib/analytics/client-consent';

/**
 * Consent-gated analytics.
 *
 * - No pixel loads and no event is sent before the shopper grants consent.
 * - All events are forwarded to BMS through our own route handler (`/api/tracking/event`)
 *   so the private BMS key never reaches the browser and `Purchase` can only ever be
 *   sent server-side.
 * - Third-party SDKs are loaded at runtime (allowed by a strict CSP with
 *   `strict-dynamic`) and never block rendering.
 */

interface AnalyticsContextValue {
  consent: 'granted' | 'denied' | null;
  setConsent: (value: 'granted' | 'denied') => Promise<void>;
  track: (event: AnalyticsEventName, payload?: AnalyticsPayload) => void;
  ready: boolean;
}

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null);

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean };
    ttq?: { track?: (...args: unknown[]) => void; load?: (id: string) => void; page?: () => void };
    _fbq?: unknown;
    __tasnimAnalyticsLoaded?: boolean;
  }
}

function loadScript(src: string, id: string) {
  if (typeof document === 'undefined') return;
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.src = src;
  script.async = true;
  document.head.appendChild(script);
}

function initialiseVendors(config: AnalyticsConfigView) {
  if (typeof window === 'undefined') return;

  if (config.googleMeasurementId && !window.gtag) {
    loadScript(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.googleMeasurementId)}`,
      'tasnim-ga',
    );
    window.dataLayer = window.dataLayer ?? [];
    window.gtag = (...args: unknown[]) => {
      (window.dataLayer as unknown[]).push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', config.googleMeasurementId, { send_page_view: false });
  }

  if (config.metaPixelId && !window.fbq) {
    const queue: unknown[][] = [];
    const fbq = ((...args: unknown[]) => {
      queue.push(args);
    }) as NonNullable<Window['fbq']>;
    fbq.queue = queue;
    window.fbq = fbq;
    window._fbq = fbq;
    loadScript('https://connect.facebook.net/en_US/fbevents.js', 'tasnim-meta');
    window.fbq('init', config.metaPixelId);
  }

  if (config.tiktokPixelId && !window.ttq) {
    loadScript(
      `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(config.tiktokPixelId)}&lib=ttq`,
      'tasnim-tiktok',
    );
  }
}

function vendorTrack(
  event: AnalyticsEventName,
  payload: AnalyticsPayload,
  config: AnalyticsConfigView,
) {
  if (typeof window === 'undefined') return;

  if (config.googleMeasurementId && window.gtag) {
    window.gtag('event', event, {
      ...(payload.value ? { value: payload.value } : {}),
      ...(payload.currency ? { currency: payload.currency } : {}),
      ...(payload.content_ids?.length ? { item_ids: payload.content_ids } : {}),
      ...(payload.search_string ? { search_term: payload.search_string } : {}),
    });
  }

  if (config.metaPixelId && window.fbq) {
    window.fbq('track', event, {
      ...(payload.value ? { value: payload.value } : {}),
      ...(payload.currency ? { currency: payload.currency } : {}),
      ...(payload.content_ids?.length ? { content_ids: payload.content_ids } : {}),
      ...(payload.content_name ? { content_name: payload.content_name } : {}),
      ...(payload.content_type ? { content_type: payload.content_type } : {}),
    });
  }

  if (config.tiktokPixelId && window.ttq?.track) {
    window.ttq.track(event, {
      ...(payload.value ? { value: payload.value } : {}),
      ...(payload.currency ? { currency: payload.currency } : {}),
      ...(payload.content_ids?.length ? { content_ids: payload.content_ids } : {}),
    });
  }
}

function eventId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  }
  return `evt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function forwardToStore(event: AnalyticsEventName, payload: AnalyticsPayload, sent: Set<string>) {
  const body = JSON.stringify({
    event_name: event,
    event_id: eventId(),
    path: payload.path ?? window.location.pathname,
    ...(payload.content_ids?.length ? { content_ids: payload.content_ids.slice(0, 50) } : {}),
    ...(payload.content_name ? { content_name: payload.content_name.slice(0, 200) } : {}),
    ...(payload.content_type ? { content_type: payload.content_type.slice(0, 40) } : {}),
    ...(payload.value ? { value: payload.value } : {}),
    ...(payload.currency ? { currency: payload.currency } : {}),
    ...(payload.search_string ? { search_string: payload.search_string.slice(0, 200) } : {}),
  });

  const dedupeKey = `${event}:${payload.path ?? window.location.pathname}:${payload.content_ids?.join(',') ?? ''}`;
  if (event === 'PageView') {
    if (sent.has(dedupeKey)) return;
    sent.add(dedupeKey);
  }

  const csrf =
    document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('tasnim_csrf='))
      ?.split('=')[1] ?? '';

  void fetch('/api/tracking/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-csrf-token': decodeURIComponent(csrf) },
    body,
    keepalive: true,
    credentials: 'same-origin',
  }).catch(() => {
    /* Analytics must never break the shopping experience. */
  });
}

export function AnalyticsProvider({
  config,
  children,
}: {
  config: AnalyticsConfigView;
  children: React.ReactNode;
}) {
  const consent = useSyncExternalStore(
    subscribeConsent,
    consentSnapshot,
    consentServerSnapshot,
  );
  const ready = useSyncExternalStore(subscribeMounted, mountedSnapshot, mountedServerSnapshot);
  const pathname = usePathname();
  const sent = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (consent === 'granted' && config.enabled) initialiseVendors(config);
  }, [consent, config]);

  const track = useCallback(
    (event: AnalyticsEventName, payload: AnalyticsPayload = {}) => {
      if (consent !== 'granted') return;
      if (event === 'PageView') {
        const key = `PageView:${payload.path ?? pathname}`;
        if (sent.current.has(key)) return;
        sent.current.add(key);
      }
      vendorTrack(event, payload, config);
      forwardToStore(event, payload, sent.current);
    },
    [consent, config, pathname],
  );

  useEffect(() => {
    if (!ready) return;
    track('PageView', { path: pathname });
  }, [pathname, ready, track]);

  const setConsent = useCallback(async (value: 'granted' | 'denied') => {
    writeConsentCookie(value);
    try {
      const csrf =
        document.cookie
          .split(';')
          .map((part) => part.trim())
          .find((part) => part.startsWith('tasnim_csrf='))
          ?.split('=')[1] ?? '';
      await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': decodeURIComponent(csrf) },
        body: JSON.stringify({ analytics: value, marketing: value }),
        credentials: 'same-origin',
      });
    } catch {
      /* The cookie above is the source of truth for the browser. */
    }
  }, []);

  const value = useMemo(
    () => ({ consent, setConsent, track, ready }),
    [consent, setConsent, track, ready],
  );

  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
}

export function useAnalytics(): AnalyticsContextValue {
  const context = useContext(AnalyticsContext);
  if (!context) {
    // Analytics is optional: components may render outside the provider in tests.
    return {
      consent: null,
      setConsent: async () => undefined,
      track: () => undefined,
      ready: false,
    };
  }
  return context;
}
