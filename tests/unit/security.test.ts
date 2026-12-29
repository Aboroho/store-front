import { beforeEach, describe, expect, it } from 'vitest';
import { randomToken, safeEqual, seal, unseal } from '@/lib/security/sealed-cookie';
import { __resetRateLimitsForTests, rateLimit } from '@/lib/security/rate-limit';
import { sanitizeRichHtml } from '@/lib/seo/sanitize-html';

describe('sealed cookies', () => {
  it('round-trips a payload', () => {
    const sealed = seal({ cartId: 'cart_1', cartToken: 'secret' });
    expect(unseal<{ cartId: string }>(sealed)?.cartId).toBe('cart_1');
  });

  it('rejects tampered or foreign values', () => {
    const sealed = seal({ cartId: 'cart_1' });
    expect(unseal(sealed.slice(0, -2))).toBeNull();
    expect(unseal('not-a-sealed-value')).toBeNull();
    expect(unseal(undefined)).toBeNull();
    expect(unseal('')).toBeNull();
  });

  it('does not embed the plain text payload', () => {
    const sealed = seal({ cartId: 'cart_visible_secret' });
    expect(sealed).not.toContain('cart_visible_secret');
  });
});

describe('safeEqual', () => {
  it('compares without early exit and rejects mismatches', () => {
    expect(safeEqual('abc123', 'abc123')).toBe(true);
    expect(safeEqual('abc123', 'abc124')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(safeEqual(undefined, undefined)).toBe(false);
  });
});

describe('randomToken', () => {
  it('produces url-safe, high-entropy tokens', () => {
    const token = randomToken(24);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThan(24);
    expect(randomToken(24)).not.toBe(token);
  });
});

describe('rateLimit', () => {
  beforeEach(() => {
    __resetRateLimitsForTests();
  });

  it('allows requests up to the limit then blocks', () => {
    for (let index = 0; index < 3; index += 1) {
      expect(rateLimit({ key: 'test', limit: 3, windowMs: 1000 }).ok).toBe(true);
    }
    const blocked = rateLimit({ key: 'test', limit: 3, windowMs: 1000 });
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('keeps buckets independent', () => {
    rateLimit({ key: 'a', limit: 1, windowMs: 1000 });
    expect(rateLimit({ key: 'a', limit: 1, windowMs: 1000 }).ok).toBe(false);
    expect(rateLimit({ key: 'b', limit: 1, windowMs: 1000 }).ok).toBe(true);
  });
});

describe('sanitizeRichHtml', () => {
  it('keeps the markup a CMS page legitimately needs', () => {
    const html = sanitizeRichHtml('<h2>Care</h2><p>Wipe with a <strong>soft</strong> cloth.</p><ul><li>Store dry</li></ul>');
    expect(html).toContain('<h2>Care</h2>');
    expect(html).toContain('<strong>soft</strong>');
    expect(html).toContain('<li>Store dry</li>');
  });

  it('removes scripts, event handlers and dangerous URLs', () => {
    const html = sanitizeRichHtml(
      '<p onclick="alert(1)">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><iframe src="https://evil.example"></iframe>',
    );
    expect(html).not.toMatch(/script/i);
    expect(html).not.toMatch(/onclick/i);
    expect(html).not.toMatch(/javascript:/i);
    expect(html).not.toMatch(/iframe/i);
  });

  it('returns an empty string for missing content', () => {
    expect(sanitizeRichHtml(undefined)).toBe('');
    expect(sanitizeRichHtml(null)).toBe('');
  });
});
