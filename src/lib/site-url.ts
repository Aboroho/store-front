import 'server-only';

/**
 * Canonical storefront origin, resolved at **runtime**.
 *
 * The origin used for canonicals, Open Graph URLs, JSON-LD, the sitemap, analytics
 * `page_url` values and same-origin request checks must come from runtime
 * configuration: a value baked in at build time cannot be correct for every
 * environment the same image is deployed to (preview, staging, production).
 *
 * Resolution order:
 *   1. `SITE_URL` (preferred, runtime-only, never exposed to the browser bundle)
 *   2. `NEXT_PUBLIC_SITE_URL` (deprecated: kept so existing deployments keep working)
 *   3. `http://localhost:3000` in development/test only
 *
 * In production an `https://` origin is required, except for loopback hosts
 * (`localhost`, `127.0.0.1`, `[::1]`) so a locally-built production image can still
 * be smoke-tested without weakening the deployed configuration.
 */

const LOCAL_FALLBACK = 'http://localhost:3000';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export class SiteUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SiteUrlError';
  }
}

/**
 * Validate and normalize one configured origin.
 *
 * Accepts an absolute `http(s)` URL with no path, query or fragment; the trailing
 * slash is removed. Throws `SiteUrlError` with an actionable message otherwise.
 */
export function normalizeSiteUrl(raw: string, options: { requireHttps?: boolean } = {}): string {
  const trimmed = raw.trim();
  if (!trimmed) throw new SiteUrlError('SITE_URL is empty.');

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new SiteUrlError(`SITE_URL must be an absolute URL (received "${trimmed}").`);
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new SiteUrlError('SITE_URL must use http or https.');
  }
  if (url.pathname !== '/' && url.pathname !== '') {
    throw new SiteUrlError('SITE_URL must be an origin only, for example https://shop.example.com.');
  }
  if (url.search || url.hash) {
    throw new SiteUrlError('SITE_URL must not contain a query string or fragment.');
  }

  const isLoopback = LOOPBACK_HOSTS.has(url.hostname);
  if (options.requireHttps && url.protocol !== 'https:' && !isLoopback) {
    throw new SiteUrlError(
      'SITE_URL must be an https:// origin in production. Set SITE_URL=https://your-store-domain.com.',
    );
  }

  return url.origin;
}

let cached: { value: string; source: 'SITE_URL' | 'NEXT_PUBLIC_SITE_URL' | 'fallback' } | null = null;

export function resolveSiteUrl(): {
  value: string;
  source: 'SITE_URL' | 'NEXT_PUBLIC_SITE_URL' | 'fallback';
} {
  if (cached) return cached;

  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const requireHttps = nodeEnv === 'production';
  const primary = process.env.SITE_URL?.trim();
  const legacy = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (primary) {
    cached = { value: normalizeSiteUrl(primary, { requireHttps }), source: 'SITE_URL' };
    return cached;
  }

  if (legacy) {
    // Deprecated path: still validated exactly like SITE_URL.
    cached = {
      value: normalizeSiteUrl(legacy, { requireHttps }),
      source: 'NEXT_PUBLIC_SITE_URL',
    };
    return cached;
  }

  // `next build` runs with NODE_ENV=production and prerenders public pages before the
  // deployment's runtime environment exists. A missing value there must not fail the
  // build; the runtime (see src/instrumentation.ts) enforces it instead.
  const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

  if (requireHttps && !isBuildPhase) {
    throw new SiteUrlError(
      'SITE_URL is required at runtime in production (for example SITE_URL=https://your-store-domain.com).',
    );
  }

  cached = { value: LOCAL_FALLBACK, source: 'fallback' };
  return cached;
}

/** Canonical site origin, no trailing slash. */
export function getSiteUrl(): string {
  return resolveSiteUrl().value;
}

/** Absolute URL for a site-relative path (absolute inputs are returned unchanged). */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${getSiteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Test-only reset; never called by application code. */
export function __resetSiteUrlForTests(): void {
  cached = null;
}
