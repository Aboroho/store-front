import { NextResponse, type NextRequest } from 'next/server';

/**
 * Per-request security middleware:
 *  - issues a fresh CSP nonce for Next.js scripts (strict-dynamic + nonce);
 *  - seeds the CSRF double-submit cookie used by browser-facing mutations.
 *
 * Third-party analytics scripts are loaded at runtime only after consent, so the
 * policy does not need to whitelist their hosts in `script-src`.
 */
export default function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV !== 'production';

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${isDev ? "'unsafe-eval'" : ''}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https:",
    "frame-src https://www.googletagmanager.com https://td.doubleclick.net https://www.facebook.com https://analytics.tiktok.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "worker-src 'self' blob:",
    'upgrade-insecure-requests',
  ]
    .filter(Boolean)
    .join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('content-security-policy', csp);
  response.headers.set('x-nonce', nonce);

  if (!request.cookies.get('tasnim_csrf')?.value) {
    response.cookies.set('tasnim_csrf', crypto.randomUUID().replace(/-/g, ''), {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|images/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|woff2)$).*)',
  ],
};
