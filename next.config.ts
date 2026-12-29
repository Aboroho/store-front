import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,

  // Product media is served from the BMS media/CDN host, which is configured per
  // deployment and not known at build time. Only HTTPS remote images are allowed.
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'http', hostname: '127.0.0.1' },
    ],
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
