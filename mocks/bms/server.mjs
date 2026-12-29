#!/usr/bin/env node
/**
 * Mock BMS Ecommerce API — DEVELOPMENT AND TEST FIXTURE ONLY.
 *
 * Implements the subset of `/api/ecommerce/v1` that the storefront uses so the site
 * can be run and browser-tested without a live BMS instance. It is never imported by
 * the Next.js application and is not part of the production image.
 *
 *   node mocks/bms/server.mjs            # http://localhost:4000/api/ecommerce/v1
 *   BMS_LATENCY_MS=1200 node ...         # simulate a slow BMS
 *   BMS_FAIL_MODE=orders-500 node ...    # simulate order failures
 */
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { URL } from 'node:url';
import {
  banners,
  brands,
  categories,
  districts,
  pages,
  products,
  reviews,
  upazilas,
} from './catalogue.mjs';

const PORT = Number(process.env.MOCK_BMS_PORT ?? 4000);
const API_KEY = process.env.MOCK_BMS_API_KEY ?? 'ec_test_mock_key_1234';
const TRACKING_KEY = process.env.MOCK_BMS_TRACKING_KEY ?? 'ec_track_mock_key_5678';
const LATENCY = Number(process.env.BMS_LATENCY_MS ?? 0);
const FAIL_MODE = process.env.BMS_FAIL_MODE ?? '';

const PREFIX = '/api/ecommerce/v1';

const db = {
  carts: new Map(),
  orders: new Map(),
  ordersByCode: new Map(),
  idempotency: new Map(),
  customers: new Map(),
  customersByLogin: new Map(),
  customerTokens: new Map(),
  wishlists: new Map(),
  resetTokens: new Map(),
  trackingEvents: [],
  heartbeats: 0,
  orderSequence: 1041,
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const money = (value) => value.toFixed(2);
const now = () => new Date();
const iso = (date) => date.toISOString();
const token = (prefix) => `${prefix}_${randomBytes(18).toString('base64url')}`;
const sha = (value) => createHash('sha256').update(value).digest('hex');

function json(res, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

const ok = (res, data, headers) => json(res, 200, { ok: true, data }, headers);

function fail(res, status, code, message, fieldErrors) {
  json(res, status, {
    ok: false,
    error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) },
  });
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('INVALID_JSON');
  }
}

function stockIndex() {
  const index = new Map();
  for (const product of products) {
    for (const variant of product.variants) {
      index.set(variant.id, { product, variant });
    }
  }
  return index;
}

let STOCK = stockIndex();

/**
 * Boot-time snapshot of stock so `/__mock/reset` can restore a deterministic fixture
 * state between test runs (order placement decrements availability).
 */
const INITIAL_STOCK = new Map(
  [...STOCK.entries()].map(([id, entry]) => [
    id,
    { available: entry.variant.available, inStock: entry.variant.inStock },
  ]),
);

function resetStore() {
  STOCK = stockIndex();
  for (const [id, entry] of STOCK) {
    const initial = INITIAL_STOCK.get(id);
    if (!initial) continue;
    entry.variant.available = initial.available;
    entry.variant.inStock = initial.inStock;
  }
  db.carts.clear();
  db.orders.clear();
  db.ordersByCode.clear();
  db.idempotency.clear();
  db.customers.clear();
  db.customersByLogin.clear();
  db.customerTokens.clear();
  db.wishlists.clear();
  db.resetTokens.clear();
  db.trackingEvents.length = 0;
  db.heartbeats = 0;
  db.orderSequence = 1041;
}

function findVariant(stockItemId) {
  const entry = STOCK.get(stockItemId);
  if (!entry) return null;
  return entry;
}

function discountForCoupon(couponCode, subtotal) {
  if (!couponCode) return { discount: 0, coupon: null };
  const code = couponCode.toUpperCase();
  if (code === 'EID10' && subtotal >= 1000) {
    return {
      discount: Math.round(subtotal * 0.1 * 100) / 100,
      coupon: { code, valid: true },
    };
  }
  if (code === 'NEW500' && subtotal >= 3000) {
    return { discount: 500, coupon: { code, valid: true } };
  }
  return { discount: 0, coupon: { code, valid: false } };
}

function deliveryForDistrict(district) {
  const normalised = (district ?? '').trim();
  if (normalised === 'Dhaka') {
    return { deliveryCharge: 80, source: 'STORE_GROUP', groupName: 'Dhaka city' };
  }
  return { deliveryCharge: 150, source: 'STORE_DEFAULT', groupName: undefined };
}

function buildQuote({ items, couponCode, deliveryDistrict }) {
  const lines = [];
  let subtotal = 0;
  for (const item of items) {
    const found = findVariant(item.stockItemId);
    if (!found) {
      fail2 = { status: 422, code: 'VALIDATION', message: 'Unknown stock item.' };
      return null;
    }
    const unit = Number(found.variant.price);
    subtotal += unit * item.quantity;
    lines.push({
      stockItemId: item.stockItemId,
      quantity: item.quantity,
      unitPrice: money(unit),
      lineTotal: money(unit * item.quantity),
      available: found.variant.available,
      sufficient: found.variant.available >= item.quantity,
      title: found.product.title,
      variant: found.variant.variant,
      sku: found.variant.sku,
      imageUrl: found.variant.imageUrl,
    });
  }

  const { discount, coupon } = discountForCoupon(couponCode, subtotal);
  const delivery = deliveryDistrict ? deliveryForDistrict(deliveryDistrict) : null;
  const total = subtotal - discount + (delivery?.deliveryCharge ?? 0);

  return {
    currency: 'BDT',
    subtotal: money(subtotal),
    discount: money(discount),
    ...(delivery ? { deliveryCharge: money(delivery.deliveryCharge), total: money(total) } : {}),
    ...(coupon ? { coupon } : {}),
    items: lines,
  };
}

let fail2 = null;

/* -------------------------------------------------------------------------- */
/* Catalogue handlers                                                         */
/* -------------------------------------------------------------------------- */

function publicVariant(variant) {
  return {
    id: variant.id,
    sku: variant.sku,
    title: variant.title,
    variant: variant.variant,
    price: variant.price,
    listPrice: variant.listPrice,
    sellingPrice: variant.sellingPrice,
    discountPrice: variant.discountPrice,
    onSale: variant.onSale,
    attributes: variant.attributes,
    available: variant.available,
    inStock: variant.inStock,
    imageUrl: variant.imageUrl,
  };
}

function listItem(product) {
  const variants = product.variants.map(publicVariant);
  const inStock = variants.some((variant) => variant.inStock);
  return {
    id: product.id,
    title: product.title,
    slug: product.slug,
    category: product.category,
    brand: product.brand,
    featured: product.featured,
    imageUrl: product.imageUrl,
    priceFrom: product.priceFrom,
    inStock,
    variants,
  };
}

/**
 * Fixture size chart for footwear, mirroring the shape BMS publishes (product override
 * or the category guide). Purely mock data so the storefront's size-guide UI can be
 * exercised end to end; never shipped as production content.
 */
const FOOTWEAR_SIZE_GUIDE = {
  title: 'Size guide',
  notes: 'Measure your foot from heel to longest toe while standing.',
  categoryName: 'Shoes',
  chart: {
    columns: ['EU', 'UK', 'US', 'Foot length (cm)'],
    rows: [
      ['36', '3.5', '6', '22.5'],
      ['37', '4', '6.5', '23.0'],
      ['38', '5', '7', '24.0'],
      ['39', '6', '8', '24.5'],
      ['40', '6.5', '8.5', '25.5'],
    ],
  },
};

const FOOTWEAR_CATEGORY_SLUGS = new Set(['shoes', 'heels', 'flats', 'sandals']);

function detailItem(product) {
  return {
    id: product.id,
    title: product.title,
    slug: product.slug,
    category: product.category,
    categorySlug: product.categorySlug,
    brand: product.brand,
    brandSlug: product.brandSlug,
    featured: product.featured,
    imageUrl: product.imageUrl,
    images: product.images,
    shortDescription: product.shortDescription,
    descriptionHtml: product.descriptionHtml,
    specifications: product.specifications,
    variants: product.variants.map(publicVariant),
    seo: product.seo,
    tags: product.tags,
    sizeGuide: FOOTWEAR_CATEGORY_SLUGS.has(product.categorySlug) ? FOOTWEAR_SIZE_GUIDE : null,
  };
}

function handleProducts(url, res) {
  const params = url.searchParams;
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const category = params.get('category');
  const brand = params.get('brand');
  const featured = params.get('featured');
  const inStock = params.get('inStock');
  const minPrice = params.get('minPrice');
  const maxPrice = params.get('maxPrice');
  const sort = params.get('sort') ?? 'title';
  const page = Math.max(1, Number(params.get('page') ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.get('pageSize') ?? 20)));

  let list = products.slice();

  if (q) {
    list = list.filter(
      (product) =>
        product.title.toLowerCase().includes(q) ||
        product.variants.some((variant) => (variant.sku ?? '').toLowerCase().includes(q)),
    );
  }
  if (category) list = list.filter((product) => product.categorySlug === category);
  if (brand) list = list.filter((product) => product.brandSlug === brand);
  if (featured === 'true') list = list.filter((product) => product.featured);
  if (inStock === 'true') list = list.filter((product) => product.variants.some((v) => v.inStock));
  if (minPrice) list = list.filter((product) => Number(product.priceFrom) >= Number(minPrice));
  if (maxPrice) list = list.filter((product) => Number(product.priceFrom) <= Number(maxPrice));

  list.sort((a, b) => {
    if (sort === 'price_asc') return Number(a.priceFrom) - Number(b.priceFrom);
    if (sort === 'price_desc') return Number(b.priceFrom) - Number(a.priceFrom);
    if (sort === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
    return a.title.localeCompare(b.title);
  });

  const total = list.length;
  const start = (page - 1) * pageSize;
  const paged = list.slice(start, start + pageSize);

  ok(res, {
    products: paged.map(listItem),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Customer helpers                                                           */
/* -------------------------------------------------------------------------- */

function customerFromRequest(req) {
  const customerToken = req.headers['x-ecommerce-customer-token'];
  if (!customerToken) return null;
  const customerId = db.customerTokens.get(customerToken);
  if (!customerId) return null;
  return db.customers.get(customerId) ?? null;
}

function publicCustomer(customer) {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    altPhone: customer.altPhone ?? null,
    addresses: customer.addresses ?? [],
  };
}

/* -------------------------------------------------------------------------- */
/* Router                                                                     */
/* -------------------------------------------------------------------------- */

async function handle(req, res) {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  if (!url.pathname.startsWith(PREFIX)) {
    return fail(res, 404, 'NOT_FOUND', 'Not found');
  }
  const path = url.pathname.slice(PREFIX.length) || '/';
  const method = req.method ?? 'GET';

  if (path === '/openapi.json') {
    return ok(res, { openapi: '3.1.0', info: { title: 'Mock BMS', version: 'v1' } });
  }

  // Authentication: every other route requires the site API key.
  const auth = req.headers.authorization ?? '';
  const isTracking = ['/tracking/events', '/tracking/events/batch', '/tracking/heartbeat'].includes(path);
  if (isTracking) {
    // Tracking is authorised with the publishable tracking key, not the private API key.
    if (auth !== `Bearer ${TRACKING_KEY}` && auth !== `Bearer ${API_KEY}`) {
      return fail(res, 401, 'UNAUTHENTICATED', 'Missing or invalid tracking credential.');
    }
  } else if (auth !== `Bearer ${API_KEY}`) {
    return fail(res, 401, 'UNAUTHENTICATED', 'Missing or invalid API credential.');
  }

  if (FAIL_MODE === 'all-500') {
    return fail(res, 500, 'INTERNAL', 'Simulated failure');
  }

  if (LATENCY > 0) await new Promise((resolve) => setTimeout(resolve, LATENCY));

  const body = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)
    ? await readBody(req).catch((error) => {
        return { __error: error.message };
      })
    : {};
  if (body && body.__error) {
    return fail(res, 400, body.__error, 'Request body could not be read.');
  }

  /* ---------------------------------- system -------------------------------- */
  if (path === '/health' && method === 'GET') {
    return ok(res, { status: 'ok', site: 'tasnim-main', checkedAt: iso(now()) });
  }

  /* ------------------------------ site & content ---------------------------- */
  if ((path === '/site' || path === '/config') && method === 'GET') {
    return ok(res, {
      name: 'Tasnim',
      slug: 'tasnim',
      publicBaseUrl: process.env.MOCK_SITE_URL ?? 'http://localhost:3000',
      currency: 'BDT',
      codEnabled: process.env.MOCK_COD_DISABLED === '1' ? false : true,
      guestCheckoutEnabled: process.env.MOCK_GUEST_DISABLED === '1' ? false : true,
      logoUrl: null,
      contactEmail: 'hello@tasnim.example',
      contactPhone: '01700000000',
      seoTitle: 'Tasnim — The art of elegance',
      seoDescription:
        "Tasnim curates women's shoes and bags for Bangladesh — elegant, considered pieces, imported and selected with care.",
      tracking: {
        metaPixelId: process.env.MOCK_META_PIXEL ?? null,
        googleMeasurementId: process.env.MOCK_GA_ID ?? null,
        tiktokPixelId: null,
      },
    });
  }

  if (path === '/locations' && method === 'GET') {
    const district = url.searchParams.get('district');
    if (district) {
      const found = districts.find(
        (entry) => entry.name.toLowerCase() === district.toLowerCase(),
      );
      if (!found) return fail(res, 404, 'NOT_FOUND', 'District not found.');
      return ok(res, {
        district: found.name,
        division: found.division,
        upazilas: upazilas[found.name] ?? [`${found.name} Sadar`],
      });
    }
    return ok(res, { divisions: [...new Set(districts.map((entry) => entry.division))], districts });
  }

  if (path === '/banners' && method === 'GET') {
    const placement = url.searchParams.get('placement');
    const list = placement ? banners.filter((banner) => banner.placement === placement) : banners;
    return ok(res, { banners: list });
  }

  if (path === '/pages' && method === 'GET') {
    return ok(res, {
      pages: pages.map(({ content: _content, ...summary }) => summary),
    });
  }

  if (path.startsWith('/pages/') && method === 'GET') {
    const slug = decodeURIComponent(path.slice('/pages/'.length));
    const page = pages.find((entry) => entry.slug === slug);
    if (!page) return fail(res, 404, 'NOT_FOUND', 'Page not found.');
    const etag = `"${sha(JSON.stringify(page)).slice(0, 16)}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag });
      return res.end();
    }
    return ok(res, { page }, { ETag: etag });
  }

  /* -------------------------------- catalogue ------------------------------- */
  if (path === '/catalog/categories' && method === 'GET') {
    return ok(res, { categories });
  }
  if (path === '/catalog/brands' && method === 'GET') {
    return ok(res, { brands });
  }
  if (path === '/catalog/products' && method === 'GET') {
    return handleProducts(url, res);
  }
  if (path === '/catalog/search/suggestions' && method === 'GET') {
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    if (!q) return ok(res, { suggestions: [] });
    const matches = products
      .filter(
        (product) =>
          product.title.toLowerCase().includes(q) ||
          product.category.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((product) => ({
        title: product.title,
        slug: product.slug,
        imageUrl: product.imageUrl,
        type: 'product',
      }));
    const terms = [...new Set(products.map((product) => product.category))]
      .filter((category) => category.toLowerCase().includes(q))
      .slice(0, 2)
      .map((category) => ({ name: category, type: 'category' }));
    return ok(res, { suggestions: [...matches, ...terms] });
  }
  if (path.startsWith('/catalog/products/') && path.endsWith('/reviews')) {
    const productId = decodeURIComponent(path.split('/')[3] ?? '');
    const list = reviews[productId] ?? [];
    if (method === 'GET') {
      const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const review of list) breakdown[review.rating] += 1;
      const total = list.reduce((sum, review) => sum + review.rating, 0);
      return ok(res, {
        summary: {
          productId,
          averageRating: list.length ? Math.round((total / list.length) * 10) / 10 : null,
          reviewCount: list.length,
          breakdown,
        },
        reviews: list,
        pagination: { page: 1, pageSize: 10, total: list.length, totalPages: 1 },
      });
    }
    if (method === 'POST') {
      if (!body.body || body.body.length < 3) {
        return fail(res, 422, 'VALIDATION', 'Review body is too short.', {
          body: 'Enter at least 3 characters.',
        });
      }
      const review = {
        id: token('rev'),
        rating: body.rating,
        title: body.title ?? null,
        body: body.body,
        authorName: body.authorName ?? 'Customer',
        verifiedPurchase: false,
        createdAt: iso(now()),
      };
      return ok(res, { review, status: 'PENDING', submitted: true });
    }
  }
  if (path.startsWith('/catalog/products/') && path.endsWith('/related')) {
    const slug = decodeURIComponent(path.split('/')[3] ?? '');
    const product = products.find((entry) => entry.slug === slug || entry.id === slug);
    const limit = Math.min(20, Math.max(1, Number(url.searchParams.get('limit') ?? 8)));
    const related = products
      .filter((entry) => entry.id !== product?.id && entry.categorySlug === product?.categorySlug)
      .slice(0, limit);
    const fallback = products.filter((entry) => entry.id !== product?.id).slice(0, limit);
    return ok(res, { products: (related.length ? related : fallback).map(listItem) });
  }
  if (path.startsWith('/catalog/products/') && method === 'GET') {
    const slug = decodeURIComponent(path.slice('/catalog/products/'.length));
    const product = products.find((entry) => entry.slug === slug || entry.id === slug);
    if (!product) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
    return ok(res, { product: detailItem(product) });
  }

  /* -------------------------------- inventory ------------------------------- */
  if (path === '/inventory/availability' && method === 'GET') {
    const stockItemId = url.searchParams.get('stockItemId');
    const sku = url.searchParams.get('sku');
    const entry =
      (stockItemId && STOCK.get(stockItemId)) ||
      [...STOCK.values()].find((item) => item.variant.sku === sku);
    if (!entry) return fail(res, 404, 'NOT_FOUND', 'Stock item not found.');
    return ok(res, {
      stockItemId: entry.variant.id,
      sku: entry.variant.sku,
      available: entry.variant.available,
      inStock: entry.variant.inStock,
    });
  }
  if (path === '/inventory/availability/bulk' && method === 'POST') {
    const ids = body.stockItemIds ?? [];
    const items = ids
      .map((id) => STOCK.get(id))
      .filter(Boolean)
      .map((entry) => ({
        stockItemId: entry.variant.id,
        sku: entry.variant.sku,
        available: entry.variant.available,
        inStock: entry.variant.inStock,
      }));
    return ok(res, { items });
  }

  /* ---------------------------------- carts --------------------------------- */
  if (path === '/carts' && method === 'POST') {
    const id = token('cart');
    const cartToken = token('ct');
    const cart = {
      id,
      token: cartToken,
      items: [],
      couponCode: null,
      customerId: customerFromRequest(req)?.id ?? null,
      createdAt: now(),
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    };
    db.carts.set(id, cart);
    return ok(res, {
      id,
      items: [],
      couponCode: null,
      expiresAt: iso(cart.expiresAt),
      cartToken,
    });
  }

  if (path.startsWith('/carts/')) {
    const segments = path.split('/').filter(Boolean);
    const cartId = segments[1];
    const cart = db.carts.get(cartId);
    const suppliedToken = req.headers['x-ecommerce-cart-token'];
    if (!cart) return fail(res, 404, 'NOT_FOUND', 'Cart not found.');
    if (suppliedToken !== cart.token) {
      return fail(res, 401, 'CART_TOKEN_REQUIRED', 'A valid cart token is required.');
    }

    const renderCart = () => {
      const quote = cart.items.length
        ? buildQuote({
            items: cart.items,
            couponCode: cart.couponCode,
            deliveryDistrict: cart.deliveryDistrict,
          })
        : null;
      return {
        id: cart.id,
        items: cart.items,
        couponCode: cart.couponCode,
        expiresAt: iso(cart.expiresAt),
        ...(quote
          ? {
              quote: {
                currency: 'BDT',
                subtotal: quote.subtotal,
                discount: quote.discount,
                items: quote.items,
                coupon: quote.coupon,
              },
            }
          : {}),
      };
    };

    if (segments.length === 2 && method === 'GET') {
      return ok(res, renderCart());
    }

    if (segments.length === 2 && method === 'PATCH') {
      if (Array.isArray(body.items)) {
        if (body.items.length > 50) {
          return fail(res, 422, 'VALIDATION', 'Too many cart lines.');
        }
        const ids = body.items.map((item) => item.stockItemId);
        if (new Set(ids).size !== ids.length) {
          return fail(res, 422, 'VALIDATION', 'Duplicate stock items are not allowed.', {
            items: 'Duplicate stock items must be combined.',
          });
        }
        for (const item of body.items) {
          const found = findVariant(item.stockItemId);
          if (!found) {
            return fail(res, 422, 'VALIDATION', 'An item is no longer available.', {
              items: 'Remove the unavailable item.',
            });
          }
        }
        cart.items = body.items.map((item) => ({
          stockItemId: item.stockItemId,
          quantity: Math.max(0, Math.trunc(item.quantity)),
        }));
      }
      if (body.couponCode !== undefined) {
        cart.couponCode = body.couponCode;
      }
      return ok(res, renderCart());
    }

    if (segments.length === 2 && method === 'DELETE') {
      db.carts.delete(cartId);
      return ok(res, { deleted: true });
    }

    if (segments[2] === 'validate' && method === 'POST') {
      const quote = buildQuote({ items: cart.items, couponCode: cart.couponCode });
      if (!quote) return fail(res, 422, 'VALIDATION', 'Cart could not be validated.');
      return ok(res, quote);
    }

    if (segments[2] === 'coupon' && method === 'POST') {
      const code = String(body.code ?? '').toUpperCase();
      const { coupon } = discountForCoupon(code, 999999);
      if (!coupon?.valid) {
        return fail(res, 422, 'VALIDATION', 'This coupon is not valid.', {
          code: 'This coupon is not valid.',
        });
      }
      cart.couponCode = code;
      return ok(res, { cart: renderCart(), coupon });
    }
    if (segments[2] === 'coupon' && method === 'DELETE') {
      cart.couponCode = null;
      return ok(res, { cart: renderCart() });
    }

    if (segments[2] === 'merge' && method === 'POST') {
      const customer = customerFromRequest(req);
      if (!customer) return fail(res, 401, 'UNAUTHENTICATED', 'Customer token required.');
      const source = db.carts.get(body.sourceCartId);
      if (!source || source.token !== body.sourceCartToken) {
        return fail(res, 404, 'NOT_FOUND', 'Source cart not found.');
      }
      for (const item of source.items) {
        const existing = cart.items.find((line) => line.stockItemId === item.stockItemId);
        if (existing) existing.quantity += item.quantity;
        else cart.items.push({ ...item });
      }
      db.carts.delete(source.id);
      return ok(res, { ...renderCart(), cartToken: cart.token });
    }
  }

  /* ------------------------- quotes, coupons, shipping ---------------------- */
  if ((path === '/cart/quote' || path === '/checkout/quote' || path === '/checkout/validate') && method === 'POST') {
    const quote = buildQuote({
      items: body.items ?? [],
      couponCode: body.couponCode,
      deliveryDistrict: body.deliveryDistrict,
    });
    if (!quote) return fail(res, 422, fail2.code, fail2.message);
    return ok(res, quote);
  }

  if (path === '/coupons' && method === 'GET') {
    return ok(res, {
      coupons: [
        {
          code: 'EID10',
          discountType: 'PERCENT',
          discountValue: '10',
          minimumOrderAmount: '1000.00',
          endsAt: '2026-12-31T23:59:59.000Z',
        },
        {
          code: 'NEW500',
          discountType: 'FIXED',
          discountValue: '500',
          minimumOrderAmount: '3000.00',
          endsAt: '2026-12-31T23:59:59.000Z',
        },
      ],
    });
  }
  if (path === '/coupons/validate' && method === 'POST') {
    const { discount, coupon } = discountForCoupon(body.code, Number(body.subtotal ?? 0));
    return ok(res, {
      valid: coupon?.valid ?? false,
      code: String(body.code ?? '').toUpperCase(),
      discountType: 'PERCENT',
      discountAmount: money(discount),
      ...(coupon?.valid ? {} : { message: 'This coupon does not apply to this order.' }),
    });
  }

  if (path === '/shipping/methods' && method === 'GET') {
    return ok(res, {
      currency: 'BDT',
      deliveryChargeSource: 'STORE',
      defaultDeliveryCharge: '150.00',
      groups: [
        {
          id: 'grp_dhaka',
          name: 'Dhaka city',
          priority: 1,
          deliveryCharge: '80.00',
          districts: ['Dhaka'],
        },
      ],
    });
  }
  if (path === '/shipping/quote' && method === 'POST') {
    const delivery = deliveryForDistrict(body.district);
    return ok(res, {
      deliveryCharge: money(delivery.deliveryCharge),
      district: body.district ?? null,
      source: delivery.source,
      groupName: delivery.groupName ?? null,
      currency: 'BDT',
    });
  }

  if (path === '/payments/methods' && method === 'GET') {
    return ok(res, {
      currency: 'BDT',
      methods: [
        { id: 'COD', name: 'Cash on delivery', enabled: true },
        { id: 'BKASH', name: 'bKash', enabled: true },
      ],
    });
  }

  /* --------------------------------- orders --------------------------------- */
  if ((path === '/orders' || path === '/checkout') && method === 'POST') {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 120) {
      return fail(res, 400, 'IDEMPOTENCY_KEY_REQUIRED', 'An Idempotency-Key header is required.');
    }
    const bodyHash = sha(JSON.stringify(body));
    const previous = db.idempotency.get(idempotencyKey);
    if (previous) {
      if (previous.bodyHash !== bodyHash) {
        return fail(res, 409, 'CONFLICT', 'This idempotency key was used with a different request.');
      }
      return ok(res, previous.order);
    }
    if (FAIL_MODE === 'orders-500') {
      return fail(res, 500, 'INTERNAL', 'Simulated order failure');
    }

    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      return fail(res, 422, 'VALIDATION', 'An order needs at least one item.', {
        items: 'Add an item.',
      });
    }
    if (!body.customerName || body.customerName.trim().length < 2) {
      return fail(res, 422, 'VALIDATION', 'Customer name is required.', {
        customerName: 'Enter your name.',
      });
    }
    if (!/^01[3-9]\d{8}$/.test(String(body.customerPhone ?? ''))) {
      return fail(res, 422, 'VALIDATION', 'Phone number is invalid.', {
        customerPhone: 'Enter a valid mobile number.',
      });
    }
    if (!body.deliveryDistrict) {
      return fail(res, 422, 'VALIDATION', 'Delivery district is required.', {
        deliveryDistrict: 'Select a district.',
      });
    }

    const quote = buildQuote({
      items,
      couponCode: body.couponCode,
      deliveryDistrict: body.deliveryDistrict,
    });
    if (!quote) return fail(res, 422, 'VALIDATION', 'Order items are invalid.');
    if (quote.items.some((item) => !item.sufficient)) {
      return fail(res, 422, 'VALIDATION', 'Some items are not available in that quantity.', {
        items: 'Reduce the quantity or remove the item.',
      });
    }

    // Reserve stock.
    for (const line of quote.items) {
      const found = findVariant(line.stockItemId);
      found.variant.available -= line.quantity;
      found.variant.inStock = found.variant.available > 0;
    }

    db.orderSequence += 1;
    const code = `ORD-${String(db.orderSequence).padStart(6, '0')}`;
    const order = {
      id: token('ord'),
      code,
      status: 'PROCESSING',
      statusLabel: 'Order processing',
      paymentMethod: 'COD',
      paymentStatus: 'UNPAID',
      currency: 'BDT',
      subtotal: quote.subtotal,
      discount: quote.discount,
      deliveryCharge: quote.deliveryCharge ?? '0.00',
      customerCollectable: quote.total ?? quote.subtotal,
      total: quote.total ?? quote.subtotal,
      purchaseEventId: body.purchaseEventId ?? null,
      createdAt: iso(now()),
      items: quote.items.map((line, index) => ({
        id: `ol_${index + 1}`,
        title: line.title,
        variant: line.variant,
        sku: line.sku,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        status: 'PROCESSING',
        imageUrl: line.imageUrl,
      })),
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerAltPhone: body.customerAltPhone ?? null,
      deliveryAddress: body.deliveryAddress,
      deliveryDistrict: body.deliveryDistrict,
      deliveryUpazila: body.deliveryUpazila ?? null,
      deliveryNote: body.deliveryNote ?? null,
      externalOrderId: body.externalOrderId ?? null,
      customerId: customerFromRequest(req)?.id ?? null,
    };

    db.orders.set(order.id, order);
    db.ordersByCode.set(order.code, order);
    db.idempotency.set(idempotencyKey, { bodyHash, order });

    return ok(res, order, { 'Idempotent-Replayed': 'false' });
  }

  if (path === '/orders' && method === 'GET') {
    const customer = customerFromRequest(req);
    if (!customer) return fail(res, 401, 'UNAUTHENTICATED', 'Customer token required.');
    const list = [...db.orders.values()]
      .filter((order) => order.customerId === customer.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return ok(res, {
      orders: list.map((order) => ({
        id: order.id,
        code: order.code,
        status: order.status,
        statusLabel: order.statusLabel,
        paymentStatus: order.paymentStatus,
        createdAt: order.createdAt,
        total: order.customerCollectable,
        items: order.items,
      })),
      pagination: { page: 1, pageSize: 20, total: list.length, totalPages: 1 },
    });
  }

  if (path === '/orders/track' && method === 'GET') {
    const code = url.searchParams.get('code') ?? '';
    const phone = url.searchParams.get('phone') ?? '';
    const order = db.ordersByCode.get(code);
    if (!order || order.customerPhone !== phone) {
      return fail(res, 404, 'NOT_FOUND', 'No order matches those details.');
    }
    return ok(res, orderTrackingPayload(order));
  }

  if (path.startsWith('/orders/')) {
    const segments = path.split('/').filter(Boolean);
    const orderId = decodeURIComponent(segments[1] ?? '');
    const customer = customerFromRequest(req);
    const order = [...db.orders.values()].find(
      (entry) => entry.id === orderId || entry.code === orderId,
    );
    if (!customer) return fail(res, 401, 'UNAUTHENTICATED', 'Customer token required.');
    if (!order || order.customerId !== customer.id) {
      return fail(res, 404, 'NOT_FOUND', 'Order not found.');
    }
    if (segments[2] === 'tracking' && method === 'GET') {
      return ok(res, orderTrackingPayload(order));
    }
    if (segments[2] === 'cancel' && method === 'POST') {
      if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.status)) {
        return fail(res, 422, 'VALIDATION', 'This order can no longer be cancelled.');
      }
      order.status = 'CANCELLED';
      order.statusLabel = 'Cancelled';
      return ok(res, { cancelled: true, status: order.status });
    }
    if (method === 'GET') {
      return ok(res, order);
    }
  }

  /* -------------------------------- customers ------------------------------- */
  if ((path === '/customers/register' || path === '/customers/auth/register') && method === 'POST') {
    const { name, email, phone, password } = body;
    if (!name || name.trim().length < 2) {
      return fail(res, 422, 'VALIDATION', 'Name is required.', { name: 'Enter your name.' });
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email ?? ''))) {
      return fail(res, 422, 'VALIDATION', 'Email is invalid.', { email: 'Enter a valid email.' });
    }
    if (!/^01[3-9]\d{8}$/.test(String(phone ?? ''))) {
      return fail(res, 422, 'VALIDATION', 'Phone is invalid.', { phone: 'Enter a valid phone.' });
    }
    if (!password || password.length < 10) {
      return fail(res, 422, 'VALIDATION', 'Password is too short.', {
        password: 'Use at least 10 characters.',
      });
    }
    if (db.customersByLogin.has(String(email).toLowerCase())) {
      return fail(res, 409, 'CONFLICT', 'An account with that email already exists.');
    }
    const customer = {
      id: token('cus'),
      name: name.trim(),
      email: String(email).toLowerCase(),
      phone,
      altPhone: null,
      passwordHash: sha(password),
      addresses: [],
    };
    db.customers.set(customer.id, customer);
    db.customersByLogin.set(customer.email, customer.id);
    db.customersByLogin.set(customer.phone, customer.id);
    const customerToken = token('ctok');
    db.customerTokens.set(customerToken, customer.id);
    return ok(res, {
      customer: publicCustomer(customer),
      customerToken,
      expiresAt: iso(new Date(Date.now() + 30 * 24 * 3600 * 1000)),
    });
  }

  if ((path === '/customers/login' || path === '/customers/auth/login') && method === 'POST') {
    const login = String(body.login ?? '').toLowerCase();
    const customerId = db.customersByLogin.get(login);
    const customer = customerId ? db.customers.get(customerId) : null;
    if (!customer || customer.passwordHash !== sha(String(body.password ?? ''))) {
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    const customerToken = token('ctok');
    db.customerTokens.set(customerToken, customer.id);
    return ok(res, {
      customer: publicCustomer(customer),
      customerToken,
      expiresAt: iso(new Date(Date.now() + 30 * 24 * 3600 * 1000)),
    });
  }

  if (path.startsWith('/customers/')) {
    const customer = customerFromRequest(req);
    if (!customer) return fail(res, 401, 'UNAUTHENTICATED', 'Customer token required.');

    if (path === '/customers/logout' && method === 'POST') {
      const supplied = req.headers['x-ecommerce-customer-token'];
      db.customerTokens.delete(supplied);
      return ok(res, { loggedOut: true });
    }
    if (path === '/customers/me' && method === 'GET') {
      return ok(res, publicCustomer(customer));
    }
    if (path === '/customers/me' && method === 'PATCH') {
      if (body.name) customer.name = body.name;
      if (body.phone) {
        customer.phone = body.phone;
        db.customersByLogin.set(body.phone, customer.id);
      }
      if (body.altPhone !== undefined) customer.altPhone = body.altPhone;
      if (body.email) {
        customer.email = body.email;
        db.customersByLogin.set(body.email, customer.id);
      }
      if (Array.isArray(body.addresses)) {
        customer.addresses = body.addresses.map((address, index) => ({
          id: address.id ?? `addr_${index + 1}`,
          ...address,
        }));
      }
      return ok(res, publicCustomer(customer));
    }
    if (path === '/customers/me/password' && method === 'POST') {
      if (customer.passwordHash !== sha(String(body.currentPassword ?? ''))) {
        return fail(res, 401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
      }
      if (String(body.newPassword ?? '').length < 10) {
        return fail(res, 422, 'VALIDATION', 'Password is too short.', {
          newPassword: 'Use at least 10 characters.',
        });
      }
      customer.passwordHash = sha(body.newPassword);
      return ok(res, { changed: true });
    }
    if (path === '/customers/me/addresses') {
      if (method === 'GET') return ok(res, { addresses: customer.addresses ?? [] });
      if (method === 'POST') {
        if ((customer.addresses ?? []).length >= 10) {
          return fail(res, 422, 'VALIDATION', 'Address limit reached.');
        }
        const address = { id: token('addr'), ...body };
        customer.addresses = [...(customer.addresses ?? []), address];
        return ok(res, address);
      }
    }
    if (path.startsWith('/customers/me/addresses/')) {
      const addressId = decodeURIComponent(path.split('/')[4] ?? '');
      const index = (customer.addresses ?? []).findIndex((address) => address.id === addressId);
      if (index === -1) return fail(res, 404, 'NOT_FOUND', 'Address not found.');
      if (method === 'PUT') {
        customer.addresses[index] = { id: addressId, ...body };
        return ok(res, customer.addresses[index]);
      }
      if (method === 'DELETE') {
        customer.addresses.splice(index, 1);
        return ok(res, { deleted: true });
      }
    }
    if (path === '/customers/password-reset/request' && method === 'POST') {
      return ok(res, {
        requested: true,
        message: 'If that email is registered, a reset link has been sent.',
      });
    }
  }

  if (path === '/customers/password-reset/request' && method === 'POST') {
    return ok(res, {
      requested: true,
      message: 'If that email is registered, a reset link has been sent.',
    });
  }
  if (path === '/customers/password-reset/confirm' && method === 'POST') {
    if (String(body.password ?? '').length < 10) {
      return fail(res, 422, 'VALIDATION', 'Password is too short.');
    }
    return ok(res, { reset: true });
  }

  /* --------------------------------- wishlist ------------------------------- */
  if (path === '/wishlist' && method === 'GET') {
    const customer = customerFromRequest(req);
    const guestToken = req.headers['x-ecommerce-wishlist-token'];
    const key = customer ? `customer:${customer.id}` : guestToken ? `guest:${guestToken}` : null;
    if (!key) return ok(res, { wishlist: { id: null, items: [] }, guestToken: null });
    const wishlist = db.wishlists.get(key) ?? { id: token('wl'), items: [] };
    db.wishlists.set(key, wishlist);
    return ok(res, { wishlist, guestToken: null });
  }

  if (path === '/wishlist/items' && method === 'POST') {
    const customer = customerFromRequest(req);
    let guestToken = req.headers['x-ecommerce-wishlist-token'];
    const productId = body.productId;
    const product = products.find((entry) => entry.id === productId || entry.slug === productId);
    if (!product) return fail(res, 404, 'NOT_FOUND', 'Product not found.');

    let issuedGuestToken = null;
    if (!customer && !guestToken) {
      guestToken = token('wt');
      issuedGuestToken = guestToken;
    }
    const key = customer ? `customer:${customer.id}` : `guest:${guestToken}`;
    const wishlist = db.wishlists.get(key) ?? { id: token('wl'), items: [] };
    if (!wishlist.items.some((item) => item.productId === product.id)) {
      wishlist.items.push({
        productId: product.id,
        title: product.title,
        slug: product.slug,
        imageUrl: product.imageUrl,
        priceFrom: product.priceFrom,
        inStock: product.variants.some((variant) => variant.inStock),
        addedAt: iso(now()),
      });
    }
    db.wishlists.set(key, wishlist);
    return ok(res, { wishlist, guestToken: issuedGuestToken });
  }

  if (path.startsWith('/wishlist/items/') && method === 'DELETE') {
    const customer = customerFromRequest(req);
    const guestToken = req.headers['x-ecommerce-wishlist-token'];
    const productId = decodeURIComponent(path.split('/')[3] ?? '');
    const key = customer ? `customer:${customer.id}` : `guest:${guestToken}`;
    const wishlist = db.wishlists.get(key);
    if (wishlist) wishlist.items = wishlist.items.filter((item) => item.productId !== productId);
    return ok(res, { wishlist: wishlist ?? { id: null, items: [] }, guestToken: null });
  }

  if (path === '/wishlist/merge' && method === 'POST') {
    const customer = customerFromRequest(req);
    if (!customer) return fail(res, 401, 'UNAUTHENTICATED', 'Customer token required.');
    const guestKey = `guest:${body.guestToken}`;
    const guest = db.wishlists.get(guestKey);
    const customerKey = `customer:${customer.id}`;
    const wishlist = db.wishlists.get(customerKey) ?? { id: token('wl'), items: [] };
    for (const item of guest?.items ?? []) {
      if (!wishlist.items.some((existing) => existing.productId === item.productId)) {
        wishlist.items.push(item);
      }
    }
    db.wishlists.delete(guestKey);
    db.wishlists.set(customerKey, wishlist);
    return ok(res, wishlist);
  }

  /* -------------------------------- tracking -------------------------------- */
  if (path === '/tracking/config' && method === 'GET') {
    return ok(res, {
      metaPixelId: process.env.MOCK_META_PIXEL ?? null,
      googleMeasurementId: process.env.MOCK_GA_ID ?? null,
      tiktokPixelId: null,
      enabledEvents: { PageView: true, ViewContent: true, AddToCart: true, Purchase: true },
    });
  }
  if (path === '/tracking/events' && method === 'POST') {
    db.trackingEvents.push({ ...body, receivedAt: iso(now()) });
    return ok(res, { queued: 1 });
  }
  if (path === '/tracking/events/batch' && method === 'POST') {
    const events = body.events ?? [];
    db.trackingEvents.push(...events.map((event) => ({ ...event, receivedAt: iso(now()) })));
    return ok(res, { queued: events.length });
  }
  if (path === '/tracking/heartbeat' && method === 'POST') {
    db.heartbeats += 1;
    return ok(res, { recorded: true });
  }

  /* -------------------------------- debugging ------------------------------- */
  if (path === '/__mock/stats' && method === 'GET') {
    return ok(res, {
      carts: db.carts.size,
      orders: db.orders.size,
      customers: db.customers.size,
      trackingEvents: db.trackingEvents.length,
      idempotencyKeys: db.idempotency.size,
    });
  }
  if (path === '/__mock/reset' && method === 'POST') {
    resetStore();
    return ok(res, { reset: true });
  }
  if (path === '/__mock/orders' && method === 'GET') {
    return ok(res, { orders: [...db.orders.values()] });
  }

  return fail(res, 404, 'NOT_FOUND', `Unsupported mock route: ${method} ${path}`);
}

function orderTrackingPayload(order) {
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    statusLabel: order.statusLabel,
    courierStatus: null,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    subtotal: order.subtotal,
    discount: order.discount,
    deliveryCharge: order.deliveryCharge,
    customerCollectable: order.customerCollectable,
    createdAt: order.createdAt,
    updatedAt: order.createdAt,
    items: order.items,
    customerName: order.customerName,
    deliveryAddress: order.deliveryAddress,
    deliveryDistrict: order.deliveryDistrict,
    deliveryUpazila: order.deliveryUpazila,
    tracking: null,
    timeline: [
      {
        status: 'PROCESSING',
        label: 'Order processing',
        scope: 'ORDER',
        at: order.createdAt,
      },
    ],
  };
}

createServer((req, res) => {
  handle(req, res)
    .catch((error) => {
      console.error('[mock-bms] error', error);
      if (!res.headersSent) fail(res, 500, 'INTERNAL', 'Mock server error.');
    })
    .finally(() => {
      if (!res.writableEnded) res.end();
    });
}).listen(PORT, '0.0.0.0', () => {
  console.log(`[mock-bms] listening on http://0.0.0.0:${PORT}${PREFIX}`);
  console.log(`[mock-bms] API key: ${API_KEY}`);
  if (LATENCY) console.log(`[mock-bms] latency: ${LATENCY}ms`);
  if (FAIL_MODE) console.log(`[mock-bms] fail mode: ${FAIL_MODE}`);
});
