import type { NextConfig } from 'next';

/**
 * Remote image allowlist.
 *
 * `next/image` only optimises and serves remote images from hosts named here. BMS
 * media lives on a per-deployment CDN, so the hosts are supplied at build time via
 * `BMS_MEDIA_HOSTS` (comma separated, `*.` subdomain wildcards allowed) and the BMS
 * API host is added automatically. A catch-all `**` is rejected on purpose: it would
 * turn the image optimiser into an open proxy for any internet host.
 */
function remoteImagePatterns(): NonNullable<NextConfig['images']>['remotePatterns'] {
  const patterns: NonNullable<NextConfig['images']>['remotePatterns'] = [];
  const push = (hostname: string) => {
    const host = hostname.trim().toLowerCase();
    if (!host || host === '**' || host.includes('/') || host.includes(':')) return;
    patterns.push({ protocol: 'https', hostname: host });
  };

  for (const host of (process.env.BMS_MEDIA_HOSTS ?? '').split(',')) push(host);

  const bmsBase = process.env.BMS_API_BASE_URL;
  if (bmsBase) {
    try {
      push(new URL(bmsBase).hostname);
    } catch {
      /* an invalid base URL is reported by the runtime env validation */
    }
  }

  // Local development and the bundled mock BMS serve images over plain http.
  if (process.env.NODE_ENV !== 'production') {
    patterns.push({ protocol: 'http', hostname: 'localhost' });
    patterns.push({ protocol: 'http', hostname: '127.0.0.1' });
  }

  // De-duplicate while keeping the configured order.
  return patterns.filter(
    (pattern, index) => patterns.findIndex((entry) => entry.hostname === pattern.hostname) === index,
  );
}

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,

  // Only allow-listed hosts may be optimised; see `remoteImagePatterns`.
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: remoteImagePatterns(),
    dangerouslyAllowSVG: false,
    deviceSizes: [360, 414, 640, 768, 1024, 1280, 1536, 1920],
    imageSizes: [64, 96, 128, 160, 200, 256, 320, 384],
  },

  experimental: {
    optimizePackageImports: ['lucide-react'],
  },

  // The preview proxy serves the dev server from a generated hostname. Only affects
  // `next dev`; production builds ignore it.
  allowedDevOrigins: ['*.e2b.app', '*.arena.ai', 'localhost', '127.0.0.1'],

  // CMS pages are published by BMS under their own slugs. Policy pages have friendly
  // storefront URLs, so the raw slug permanently redirects instead of rendering a
  // duplicate at a second address.
  async redirects() {
    return [
      { source: '/pages/about-us', destination: '/about', permanent: true },
      { source: '/pages/contact', destination: '/contact', permanent: true },
      { source: '/pages/shipping-policy', destination: '/shipping-policy', permanent: true },
      {
        source: '/pages/return-and-exchange',
        destination: '/return-and-exchange',
        permanent: true,
      },
      { source: '/pages/privacy-policy', destination: '/privacy-policy', permanent: true },
      {
        source: '/pages/terms-and-conditions',
        destination: '/terms-and-conditions',
        permanent: true,
      },
      { source: '/terms', destination: '/terms-and-conditions', permanent: true },
      { source: '/returns', destination: '/return-and-exchange', permanent: true },
      { source: '/shipping', destination: '/shipping-policy', permanent: true },
    ];
  },

  // The Content-Security-Policy is applied per-request in `src/proxy.ts` so that a
  // fresh script nonce can be issued. Only static, non-secret headers live here.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
          },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
};

export default nextConfig;
