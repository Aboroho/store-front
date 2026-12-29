import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * Request-level integration coverage of the storefront's own route handlers, talking
 * to the real Next server and the BMS mock (`npm run mock`). No browser required.
 *
 * These tests assert the promises that matter commercially:
 *  - a shopper can fill a bag and get a server-calculated quote;
 *  - the COD order is created once, and a retry returns the same order;
 *  - guest tracking only works with the matching phone number;
 *  - private and machine endpoints stay out of the index.
 */

const HEELS_STOCK_ITEM = 'prod_heels_aria_si_36';
const MOCK_BMS_BASE = process.env.MOCK_BMS_BASE ?? 'http://localhost:4000/api/ecommerce/v1';
const MOCK_API_KEY = process.env.MOCK_BMS_API_KEY ?? 'ec_test_mock_key_1234';

let ipSequence = 0;
/** A distinct client IP per test keeps the storefront's rate-limit buckets isolated. */
function nextIp(): string {
  ipSequence += 1;
  return `10.42.${Math.floor(ipSequence / 250)}.${ipSequence % 250}`;
}

test.beforeEach(async ({ request }) => {
  // Restore the BMS fixtures (order placement decrements stock) so the suite is
  // repeatable. The mock only exposes this to holders of the test API key.
  await request
    .post(`${MOCK_BMS_BASE}/__mock/reset`, {
      data: {},
      headers: { authorization: `Bearer ${MOCK_API_KEY}` },
    })
    .catch(() => undefined);
});

async function csrfToken(request: APIRequestContext, ip: string): Promise<string> {
  await request.get('/', { headers: { 'x-forwarded-for': ip } });
  const state = await request.storageState();
  const cookie = state.cookies.find((entry) => entry.name === 'tasnim_csrf');
  expect(cookie, 'the proxy should seed a CSRF cookie').toBeTruthy();
  return cookie?.value ?? '';
}

async function mutate(
  request: APIRequestContext,
  path: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  data: unknown,
  csrf: string,
  ip: string,
) {
  return request.fetch(path, {
    method,
    data,
    headers: {
      'content-type': 'application/json',
      'x-csrf-token': csrf,
      origin: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
      'x-forwarded-for': ip,
    },
  });
}

test.describe('cart and checkout (COD)', () => {
  test('adds an item, quotes delivery and places a cash-on-delivery order', async ({ request }) => {
    const ip = nextIp();
    const csrf = await csrfToken(request, ip);

    const add = await mutate(
      request,
      '/api/cart/items',
      'POST',
      {
        stockItemId: HEELS_STOCK_ITEM,
        quantity: 1,
        meta: { title: 'Aria pointed heel', variant: '36', productSlug: 'aria-pointed-heel' },
      },
      csrf,
      ip,
    );
    expect(add.ok()).toBeTruthy();
    const added = await add.json();
    expect(added.data.cart.lines).toHaveLength(1);
    expect(added.data.cart.totals.subtotal).toBe('3200.00');

    const quoteResponse = await mutate(
      request,
      '/api/checkout/quote',
      'POST',
      { district: 'Dhaka' },
      csrf,
      ip,
    );
    expect(quoteResponse.ok()).toBeTruthy();
    const { quote } = (await quoteResponse.json()).data;
    expect(quote.deliveryCharge).toBe('80.00');
    expect(quote.total).toBe('3280.00');

    const phone = `018${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
    const body = {
      customerName: 'Integration Shopper',
      customerPhone: phone,
      deliveryAddress: 'House 7, Road 12, Banani',
      deliveryDistrict: 'Dhaka',
      deliveryUpazila: 'Banani',
      deliveryNote: 'Leave at reception',
    };

    const orderResponse = await mutate(request, '/api/checkout/order', 'POST', body, csrf, ip);
    expect(orderResponse.ok()).toBeTruthy();
    const order = (await orderResponse.json()).data.order;
    expect(order.code).toMatch(/^ORD-/);
    expect(order.paymentMethod).toBe('COD');
    expect(order.customerCollectable).toBe('3280.00');

    // Replaying the identical attempt must return the same order, not a duplicate.
    const retryResponse = await mutate(request, '/api/checkout/order', 'POST', body, csrf, ip);
    expect(retryResponse.ok()).toBeTruthy();
    const retried = (await retryResponse.json()).data.order;
    expect(retried.code).toBe(order.code);
    expect(retried.id).toBe(order.id);

    // The successful order consumed the cart capability.
    const cartAfter = await request.get('/api/cart', { headers: { 'x-forwarded-for': ip } });
    const cartPayload = await cartAfter.json();
    expect(cartPayload.data.cart?.lines?.length ?? 0).toBe(0);
  });

  test('rejects an invalid phone number with a field error', async ({ request }) => {
    const ip = nextIp();
    const csrf = await csrfToken(request, ip);
    await mutate(
      request,
      '/api/cart/items',
      'POST',
      { stockItemId: HEELS_STOCK_ITEM, quantity: 1 },
      csrf,
      ip,
    );

    const response = await mutate(
      request,
      '/api/checkout/order',
      'POST',
      {
        customerName: 'Bad Phone',
        customerPhone: '12345',
        deliveryAddress: 'Somewhere 1',
        deliveryDistrict: 'Dhaka',
      },
      csrf,
      ip,
    );
    expect(response.status()).toBe(422);
    const payload = await response.json();
    expect(payload.error.code).toBe('VALIDATION');
    expect(payload.error.fieldErrors?.customerPhone).toBeTruthy();
  });

  test('requires the CSRF token for cart mutations', async ({ request }) => {
    const response = await request.post('/api/cart/items', {
      data: { stockItemId: HEELS_STOCK_ITEM, quantity: 1 },
      headers: {
        'content-type': 'application/json',
        origin: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
        'x-forwarded-for': nextIp(),
      },
    });
    expect(response.status()).toBe(403);
    expect((await response.json()).error.code).toBe('CSRF_FAILED');
  });
});

test.describe('guest order tracking', () => {
  test('returns nothing for a mismatched phone number', async ({ request }) => {
    const ip = nextIp();
    const csrf = await csrfToken(request, ip);
    const response = await mutate(
      request,
      '/api/track-order',
      'POST',
      { code: 'ORD-000000', phone: '01712345678' },
      csrf,
      ip,
    );
    expect(response.ok()).toBeTruthy();
    const payload = await response.json();
    expect(payload.data.order).toBeNull();
  });
});

test.describe('public pages and crawler policy', () => {
  test('renders the catalogue and product pages', async ({ request }) => {
    const products = await request.get('/products');
    expect(products.ok()).toBeTruthy();
    const html = await products.text();
    expect(html).toContain('Aria pointed heel');

    const product = await request.get('/products/aria-pointed-heel');
    expect(product.ok()).toBeTruthy();
    const productHtml = await product.text();
    expect(productHtml).toContain('application/ld+json');
    expect(productHtml).toContain('"@type":"Product"');
    expect(productHtml).toContain('Cash on delivery');
  });

  test('serves robots.txt and sitemap.xml without private routes', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBeTruthy();
    const robotsBody = await robots.text();
    expect(robotsBody).toContain('Sitemap:');
    expect(robotsBody).toContain('/checkout');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBeTruthy();
    const sitemapBody = await sitemap.text();
    expect(sitemapBody).toContain('/products/aria-pointed-heel');
    expect(sitemapBody).not.toContain('/checkout');
    expect(sitemapBody).not.toContain('/account');
  });

  test('keeps robots.txt and sitemap.xml consistent and on the runtime origin', async ({
    request,
  }) => {
    const robots = await (await request.get('/robots.txt')).text();
    const sitemap = await (await request.get('/sitemap.xml')).text();

    // Every path robots.txt disallows must also stay out of the sitemap, otherwise
    // Search Console reports "Submitted URL blocked by robots.txt".
    const disallowed = Array.from(robots.matchAll(/^Disallow:\s*(\S+)$/gim)).map((match) =>
      match[1]?.trim().replace(/\*$/, ''),
    );
    for (const path of disallowed) {
      if (!path || path === '/') continue;
      expect(sitemap, `${path} is disallowed but listed in the sitemap`).not.toContain(
        `<loc>${path}`,
      );
    }

    // Canonical URLs come from the runtime SITE_URL, not from a build-time constant.
    const siteUrl = process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl) {
      expect(sitemap).toContain(`<loc>${siteUrl.replace(/\/$/, '')}`);
      expect(robots).toContain(`${siteUrl.replace(/\/$/, '')}/sitemap.xml`);
    }
  });

  test('marks private pages noindex', async ({ request }) => {
    for (const path of ['/cart', '/checkout', '/account/login', '/track-order']) {
      const response = await request.get(path);
      const html = await response.text();
      expect(html, `${path} should be noindex`).toContain('noindex');
    }
  });

  test('health endpoint reports liveness', async ({ request }) => {
    const response = await request.get('/api/health');
    expect([200, 503]).toContain(response.status());
    const payload = await response.json();
    expect(['ok', 'degraded', 'misconfigured']).toContain(payload.status);
    expect(payload.checks).toBeTruthy();
  });
});
