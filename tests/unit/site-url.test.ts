import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetSiteUrlForTests,
  absoluteUrl,
  getSiteUrl,
  normalizeSiteUrl,
  resolveSiteUrl,
} from '@/lib/site-url';

const ENV_KEYS = ['SITE_URL', 'NEXT_PUBLIC_SITE_URL', 'NODE_ENV', 'NEXT_PHASE'] as const;

function setEnv(values: Partial<Record<(typeof ENV_KEYS)[number], string>>) {
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, values);
  __resetSiteUrlForTests();
}

describe('normalizeSiteUrl', () => {
  it('accepts an origin and drops the trailing slash', () => {
    expect(normalizeSiteUrl('https://tasnim.example/')).toBe('https://tasnim.example');
    expect(normalizeSiteUrl(' https://tasnim.example ')).toBe('https://tasnim.example');
  });

  it('rejects paths, queries and fragments', () => {
    expect(() => normalizeSiteUrl('https://tasnim.example/shop')).toThrow(/origin only/i);
    expect(() => normalizeSiteUrl('https://tasnim.example/?a=1')).toThrow(/query string/i);
    expect(() => normalizeSiteUrl('not-a-url')).toThrow(/absolute URL/i);
  });

  it('requires https in production, except for loopback hosts', () => {
    expect(() => normalizeSiteUrl('http://tasnim.example', { requireHttps: true })).toThrow(
      /https:\/\//i,
    );
    expect(normalizeSiteUrl('http://localhost:3000', { requireHttps: true })).toBe(
      'http://localhost:3000',
    );
  });
});

describe('runtime resolution', () => {
  beforeEach(() => setEnv({}));
  afterEach(() => {
    vi.unstubAllEnvs();
    setEnv({});
  });

  it('prefers SITE_URL over the deprecated public variable', () => {
    setEnv({
      NODE_ENV: 'production',
      SITE_URL: 'https://shop.tasnim.com',
      NEXT_PUBLIC_SITE_URL: 'https://stale.example',
    });
    expect(resolveSiteUrl()).toEqual({ value: 'https://shop.tasnim.com', source: 'SITE_URL' });
    expect(getSiteUrl()).toBe('https://shop.tasnim.com');
    expect(absoluteUrl('/products')).toBe('https://shop.tasnim.com/products');
  });

  it('still honours NEXT_PUBLIC_SITE_URL as a documented fallback', () => {
    setEnv({ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'https://legacy.example' });
    expect(resolveSiteUrl().source).toBe('NEXT_PUBLIC_SITE_URL');
  });

  it('fails fast in production when nothing is configured', () => {
    setEnv({ NODE_ENV: 'production' });
    expect(() => getSiteUrl()).toThrow(/SITE_URL is required at runtime/i);
  });

  it('does not fail a production build when the value is absent yet', () => {
    setEnv({ NODE_ENV: 'production', NEXT_PHASE: 'phase-production-build' });
    expect(getSiteUrl()).toBe('http://localhost:3000');
  });

  it('falls back to localhost in development', () => {
    setEnv({ NODE_ENV: 'development' });
    expect(getSiteUrl()).toBe('http://localhost:3000');
  });

  it('rejects an http origin in production', () => {
    setEnv({ NODE_ENV: 'production', SITE_URL: 'http://shop.tasnim.com' });
    expect(() => getSiteUrl()).toThrow(/https:\/\//i);
  });

  it('returns absolute inputs untouched', () => {
    setEnv({ NODE_ENV: 'development' });
    expect(absoluteUrl('https://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
    expect(absoluteUrl('cart')).toBe('http://localhost:3000/cart');
  });
});
