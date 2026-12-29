import { afterEach, describe, expect, it } from 'vitest';
import { assertSameOrigin, clientIp, requestOrigin, trustedProxyHops } from '@/lib/api/guard';
import { __resetRateLimitsForTests, rateLimit } from '@/lib/security/rate-limit';

function request(headers: Record<string, string>): Request {
  return new Request('https://shop.example.com/api/cart/items', {
    method: 'POST',
    headers: { origin: 'https://shop.example.com', ...headers },
  });
}

function withHops(value: string | undefined, run: () => void) {
  const previous = process.env.TRUSTED_PROXY_HOPS;
  if (value === undefined) delete process.env.TRUSTED_PROXY_HOPS;
  else process.env.TRUSTED_PROXY_HOPS = value;
  try {
    run();
  } finally {
    if (previous === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = previous;
  }
}

afterEach(() => {
  __resetRateLimitsForTests();
});

describe('trusted proxy hops', () => {
  it('defaults to a single proxy and clamps nonsense values', () => {
    withHops(undefined, () => expect(trustedProxyHops()).toBe(1));
    withHops('2', () => expect(trustedProxyHops()).toBe(2));
    withHops('0', () => expect(trustedProxyHops()).toBe(0));
    withHops('abc', () => expect(trustedProxyHops()).toBe(1));
    withHops('99', () => expect(trustedProxyHops()).toBe(1));
  });
});

describe('clientIp', () => {
  it('uses the right-most forwarded entry, so a spoofed prefix cannot rotate identity', () => {
    withHops(undefined, () => {
      const spoofed = request({
        'x-forwarded-for': '1.1.1.1, 203.0.113.9',
      });
      expect(clientIp(spoofed)).toBe('203.0.113.9');

      // A client that prepends an address on every request still maps to the address the
      // edge proxy observed.
      const rotated = request({ 'x-forwarded-for': '9.9.9.9, 203.0.113.9' });
      expect(clientIp(rotated)).toBe('203.0.113.9');
    });
  });

  it('honours a deeper proxy chain', () => {
    withHops('2', () => {
      expect(clientIp(request({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }))).toBe('203.0.113.9');
    });
  });

  it('ignores forwarding headers entirely when no proxy is trusted', () => {
    withHops('0', () => {
      expect(clientIp(request({ 'x-forwarded-for': '203.0.113.9' }))).toBe('unknown');
    });
  });

  it('falls back to x-real-ip only when it is a real address', () => {
    withHops(undefined, () => {
      expect(clientIp(request({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7');
      expect(clientIp(request({ 'x-real-ip': 'not-an-ip' }))).toBe('unknown');
      expect(clientIp(request({ 'x-forwarded-for': '<<script>>' }))).toBe('unknown');
    });
  });

  it('keeps one bucket per client instead of one per spoofed header', () => {
    withHops(undefined, () => {
      const limit = { limit: 2, windowMs: 60_000 };
      const first = clientIp(request({ 'x-forwarded-for': '203.0.113.9' }));
      const second = clientIp(request({ 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }));
      expect(first).toBe(second);

      expect(rateLimit({ key: `cart.add:${first}`, ...limit }).ok).toBe(true);
      expect(rateLimit({ key: `cart.add:${second}`, ...limit }).ok).toBe(true);
      expect(rateLimit({ key: `cart.add:${second}`, ...limit }).ok).toBe(false);
    });
  });
});

describe('request origin behind a proxy', () => {
  const base = { origin: 'https://shop.example.com' };

  it('trusts the forwarded host and protocol the proxy reports', () => {
    const request = new Request('http://0.0.0.0:3000/api/cart/items', {
      method: 'POST',
      headers: {
        ...base,
        'x-forwarded-host': 'shop.example.com',
        'x-forwarded-proto': 'https',
        host: '0.0.0.0:3000',
      },
    });
    expect(requestOrigin(request)).toBe('https://shop.example.com');
  });

  it('falls back to the Host header without a proxy', () => {
    const request = new Request('http://localhost:3200/api/cart/items', {
      method: 'POST',
      headers: { ...base, host: 'localhost:3200' },
    });
    expect(requestOrigin(request)).toBe('http://localhost:3200');
  });

  it('rejects a host header that is not a hostname', () => {
    const request = new Request('http://0.0.0.0:3000/api/cart/items', {
      method: 'POST',
      headers: { ...base, host: 'evil.example.com/<script>' },
    });
    expect(requestOrigin(request)).not.toContain('<');
  });

  it('accepts a same-origin mutation through a TLS-terminating proxy', () => {
    const request = new Request('http://0.0.0.0:3000/api/cart/items', {
      method: 'POST',
      headers: {
        ...base,
        'x-forwarded-host': 'shop.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(assertSameOrigin(request)).toBeNull();
  });

  it('still rejects a cross-site origin', () => {
    const request = new Request('http://0.0.0.0:3000/api/cart/items', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        'x-forwarded-host': 'shop.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(assertSameOrigin(request)?.status).toBe(403);
  });
});
