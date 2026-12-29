import 'server-only';
import { z } from 'zod';
import { COOKIE_NAMES } from '@/lib/session/cookies';
import { safeEqual } from '@/lib/security/sealed-cookie';
import { rateLimit } from '@/lib/security/rate-limit';
import { apiFail } from './responses';

/**
 * Public-endpoint hardening: origin check, CSRF double-submit validation, request
 * size limit and per-IP rate limiting. Validation happens again server-side in the
 * route handler — client-side checks are never a control.
 */

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') ?? 'unknown';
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
  const requestUrl = new URL(request.url);
  const allowed = new Set([requestUrl.origin]);
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    try {
      allowed.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);
    } catch {
      /* ignore malformed env value here; validated in env module */
    }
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
