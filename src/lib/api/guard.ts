import 'server-only';
import { z } from 'zod';
import { COOKIE_NAMES } from '@/lib/session/cookies';
import { getSiteUrl } from '@/lib/site-url';
import { safeEqual } from '@/lib/security/sealed-cookie';
import { rateLimit } from '@/lib/security/rate-limit';
import { apiFail } from './responses';

/**
 * Public-endpoint hardening: origin check, CSRF double-submit validation, request
 * size limit and per-IP rate limiting. Validation happens again server-side in the
 * route handler — client-side checks are never a control.
 */

/**
 * Number of reverse proxies in front of this container.
 *
 * Deployment is a single edge proxy (Dokploy/Traefik) terminating TLS, so the
 * right-most `X-Forwarded-For` entry is the address that proxy observed and every
 * entry a client sends to its left is attacker-controlled. Reading the left-most
 * entry (the naive implementation) lets any client mint a fresh identity per request
 * and bypass every rate limit. Configure `TRUSTED_PROXY_HOPS` when the topology
 * differs; `0` ignores forwarding headers entirely.
 */
export function trustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS;
  if (raw === undefined || raw.trim() === '') return 1;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10) return 1;
  return parsed;
}

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6 = /^[0-9a-f:.]{3,45}$/i;

function isIp(value: string): boolean {
  if (IPV4.test(value)) return value.split('.').every((part) => Number(part) <= 255);
  return value.includes(':') && IPV6.test(value);
}

/** Client address for rate limiting, derived only from headers we trust. */
export function clientIp(request: Request): string {
  const hops = trustedProxyHops();
  if (hops > 0) {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) {
      const chain = forwarded
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      // With N trusted proxies the client address is the Nth entry from the right.
      const candidate = chain[chain.length - hops];
      if (candidate && isIp(candidate)) return candidate;
    }
    const realIp = request.headers.get('x-real-ip')?.trim();
    if (realIp && isIp(realIp)) return realIp;
  }
  // No trusted forwarding information: fall back to one shared bucket rather than
  // trusting a spoofable header.
  return 'unknown';
}

const HOST_PATTERN = /^[a-z0-9.-]+(:\d{1,5})?$/i;

function firstHeaderValue(value: string | null): string | null {
  return value?.split(',')[0]?.trim() || null;
}

/**
 * The origin the browser actually used.
 *
 * `request.url` cannot be trusted for this: the standalone server builds it from its
 * bind address (`HOSTNAME`), so it reports `http://0.0.0.0:3000` behind a proxy. The
 * reverse proxy's `X-Forwarded-Host`/`X-Forwarded-Proto` (first hop) describe the public
 * request; when they are absent the `Host` header is used. Anything that does not look
 * like a hostname is rejected rather than interpolated.
 */
export function requestOrigin(request: Request): string | null {
  const host = firstHeaderValue(request.headers.get('x-forwarded-host')) ?? request.headers.get('host')?.trim();
  if (!host || !HOST_PATTERN.test(host)) {
    try {
      return new URL(request.url).origin;
    } catch {
      return null;
    }
  }
  const forwardedProto = firstHeaderValue(request.headers.get('x-forwarded-proto'));
  const proto =
    forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto
      : request.url.startsWith('https:')
        ? 'https'
        : 'http';
  return `${proto}://${host}`;
}

export function assertSameOrigin(request: Request): Response | null {
  const origin = request.headers.get('origin');
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return apiFail(403, 'FORBIDDEN_ORIGIN', 'This request was blocked for security reasons.');
  }
  if (!origin) {
    // Non-browser clients (and some same-origin navigations) omit Origin. The CSRF
    // token check below still applies.
    return null;
  }
  const allowed = new Set<string>();
  const derived = requestOrigin(request);
  if (derived) allowed.add(derived);
  try {
    // The browser used the request URL's origin.
    allowed.add(new URL(request.url).origin);
  } catch {
    /* request.url is always absolute; ignore an unexpected parse failure */
  }
  try {
    // Runtime-configured canonical origin (validated by @/lib/site-url).
    allowed.add(new URL(getSiteUrl()).origin);
  } catch {
    /* unset/invalid canonical origin: the request origin remains the only allow-listed value */
  }
  if (!allowed.has(origin)) {
    return apiFail(403, 'FORBIDDEN_ORIGIN', 'This request was blocked for security reasons.');
  }
  return null;
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export function assertCsrf(request: Request): Response | null {
  const cookieToken = readCookie(request, COOKIE_NAMES.csrf);
  const headerToken = request.headers.get('x-csrf-token') ?? undefined;
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return apiFail(
      403,
      'CSRF_FAILED',
      'Your session security token expired. Please refresh the page and try again.',
    );
  }
  return null;
}

export interface MutationGuardOptions {
  request: Request;
  /** Rate-limit bucket name, e.g. `checkout.order`. */
  scope: string;
  limit?: number;
  windowMs?: number;
}

/** Runs the standard checks for a state-changing browser request. */
export function guardMutation({ request, scope, limit = 30, windowMs = 60_000 }: MutationGuardOptions): Response | null {
  const originFailure = assertSameOrigin(request);
  if (originFailure) return originFailure;

  const csrfFailure = assertCsrf(request);
  if (csrfFailure) return csrfFailure;

  const limited = rateLimit({ key: `${scope}:${clientIp(request)}`, limit, windowMs });
  if (!limited.ok) {
    return apiFail(429, 'RATE_LIMITED', 'Too many attempts. Please wait a moment and try again.', {
      retryable: true,
      headers: { 'Retry-After': String(limited.retryAfterSeconds) },
    });
  }
  return null;
}

export function guardRead({
  request,
  scope,
  limit = 120,
  windowMs = 60_000,
}: MutationGuardOptions): Response | null {
  const limited = rateLimit({ key: `${scope}:${clientIp(request)}`, limit, windowMs });
  if (!limited.ok) {
    return apiFail(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment.', {
      retryable: true,
      headers: { 'Retry-After': String(limited.retryAfterSeconds) },
    });
  }
  return null;
}

const MAX_BODY_BYTES = 64 * 1024;

export async function readJson<S extends z.ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<{ data: z.output<S> } | { response: Response }> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return {
      response: apiFail(415, 'UNSUPPORTED_MEDIA_TYPE', 'Requests must be sent as JSON.'),
    };
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return { response: apiFail(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.') };
  }
  let parsedJson: unknown;
  try {
    parsedJson = raw ? JSON.parse(raw) : {};
  } catch {
    return { response: apiFail(400, 'INVALID_JSON', 'The request body could not be read.') };
  }
  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.join('.') || 'form';
      if (!fieldErrors[path]) fieldErrors[path] = issue.message;
    }
    return {
      response: apiFail(422, 'VALIDATION', 'Please review the highlighted details and try again.', {
        fieldErrors,
      }),
    };
  }
  return { data: result.data };
}

export function searchParams(request: Request): URLSearchParams {
  return new URL(request.url).searchParams;
}
