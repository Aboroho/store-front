/** Shared analytics types (safe for client components). */

export type AnalyticsEventName =
  | 'PageView'
  | 'ViewContent'
  | 'Search'
  | 'AddToCart'
  | 'RemoveFromCart'
  | 'ViewCart'
  | 'InitiateCheckout'
  | 'AddShippingInfo'
  | 'Login'
  | 'Lead'
  | 'CompleteRegistration';

export type AnalyticsPlatform = 'meta' | 'google' | 'tiktok';

export interface AnalyticsPayload {
  content_ids?: string[];
  content_name?: string;
  content_type?: string;
  value?: string;
  currency?: 'BDT';
  search_string?: string;
  /** Route path (no query string) — the server builds the absolute URL. */
  path?: string;
}

export interface AnalyticsConfigView {
  googleMeasurementId?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
  enabled: boolean;
}

export const ANALYTICS_EVENT_NAMES: readonly AnalyticsEventName[] = [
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
] as const;
