# BMS Ecommerce API — verified contract

The storefront's only backend is the BMS Ecommerce API. This document records the parts
of that contract the storefront depends on. It was checked against the BMS source of
truth — `src/features/ecommerce/domain/api-routes.ts` and `domain/openapi.ts` in the BMS
repository — not against a summary. When the two disagree, BMS wins: update this file and
`src/lib/bms/*` together.

- Base path: `/api/ecommerce/v1` (configured once via `BMS_API_BASE_URL`).
- API version: `v1`; OpenAPI document version `1.2.0` at `GET /openapi.json` (no auth).
- Money is a decimal string (`"1450.00"`), never a number. Only `BDT` is supported.
- Every success is `{ "ok": true, "data": … }`; every failure is
  `{ "ok": false, "error": { "code", "message", "fieldErrors?" } }`.

## Authentication and headers

| Purpose | Header | Notes |
| --- | --- | --- |
| Store credential | `Authorization: Bearer ec_live_…` / `ec_test_…` | Server-side only. Required on every call except `GET /openapi.json`. |
| Cart ownership | `X-Ecommerce-Cart-Token: <cartToken>` | Returned once by `POST /carts`; the cart id alone is not authorisation. |
| Customer session | `X-Ecommerce-Customer-Token: <customerToken>` | Returned by register/login. |
| Wishlist ownership | `X-Ecommerce-Wishlist-Token: <guestToken>` | Returned by `GET/POST /wishlist` for guests. |
| Browser analytics | `X-Ecommerce-Public-Tracking-Key: ec_track_…` | Origin-checked, publishable. Narrower than the API key. |
| Storefront SEO feed | `X-Ecommerce-Feed-Token: ec_feed_…` (or `?token=`) | Meta product feed only; not a sitemap. |
| Idempotency | `Idempotency-Key: <8–120 chars>` | Required by `POST /orders` and the payment-gateway creates. |
| Conditional page read | `If-None-Match: <etag>` | `GET /pages/{slug}` answers `304` when unchanged. |

The storefront never sends the API key (or any customer/cart token) to the browser.

## Sites and configuration

### `GET /site` (alias `GET /config`)

Public storefront configuration for the credential's site.

```json
{ "ok": true, "data": { "site": {
  "name": "Tasnim", "slug": "tasnim", "publicBaseUrl": "https://shop.example.com",
  "currency": "BDT", "codEnabled": true, "guestCheckoutEnabled": true,
  "logoUrl": "https://…/logo.png", "contactEmail": "hello@…", "contactPhone": "+880…",
  "seoTitle": "…", "seoDescription": "…",
  "tracking": { "metaPixelId": null, "googleMeasurementId": null, "tiktokPixelId": null }
} } }
```

`publicBaseUrl` is the site's configured storefront base URL. The storefront's own
canonical origin is runtime configuration (`SITE_URL`), not this value.

## Catalogue

### `GET /catalog/products`

Query: `q`, `category`, `brand`, `featured` (boolean), `inStock` (boolean),
`minPrice`, `maxPrice`, `sort` (`title|newest|price_asc|price_desc`), `page`,
`pageSize` (max **100**). There is no `featured` sort and no relevance/`popular` sort.

```json
{ "ok": true, "data": { "products": [ … ], "pagination": { "page": 1, "pageSize": 24, "total": 96, "totalPages": 4 } } }
```

Product fields used by the storefront: `id`, `title`, `slug`, `shortDescription`,
`shortDescriptionHtml`, `descriptionHtml`, `imageUrl`, `images[{url,alt,position}]`,
`category`, `categorySlug`, `brand`, `featured`, `seo{title,description}`,
`social{title,description,image}`, `specifications[{label,value}]`, `tags[]`,
`sizeGuide{title,notes,chart{columns,rows}}`, `productDimensions`, `countryOfOrigin`,
`warranty{months,details}`, `productAttributes[{name,value,isFilterable}]`, and
`variants[]`:

```json
{ "id": "si_1", "sku": "ARIA-37", "title": "…", "variant": "37",
  "price": "3200.00", "listPrice": "3600.00", "sellingPrice": "3200.00",
  "discountPrice": null, "onSale": false, "imageUrl": "…", "available": 4,
  "inStock": true, "attributes": [{ "attribute": "Size", "attributeSlug": "size", "value": "37", "valueId": "av_1" }] }
```

`price` is what the customer pays; `listPrice`/`sellingPrice`/`discountPrice` let a
storefront show “was/now” without recomputing inheritance. Variant `id` is the
**stock item id** and is the only id used for carts, quotes and orders.

### Other catalogue reads

| Endpoint | Query | Notes |
| --- | --- | --- |
| `GET /catalog/categories` | — | `{ categories: [{id,name,slug,imageUrl,description,productCount}] }` |
| `GET /catalog/brands` | — | `{ brands: [{id,name,slug}] }` |
| `GET /catalog/products/{idOrSlug}` | — | Full product detail (same shape as a list item) |
| `GET /catalog/products/{id}/related` | `limit` 1–20 | `{ products: [...] }` |
| `GET /catalog/search/suggestions` | `q` | Shape not fully documented; parse defensively |
| `GET /catalog/products/{id}/reviews` | `page`, `pageSize` (max 50) | `{ summary{averageRating,reviewCount,breakdown}, reviews[], pagination }` |
| `POST /catalog/products/{id}/reviews` | body `{rating 1–5, title?, body 3–2000, authorName?}` | `201`, review stored as `PENDING`; `409 ALREADY_REVIEWED` |

There is **no** review-eligibility endpoint and no separate ratings endpoint.

## Inventory

| Endpoint | Body / query | Response |
| --- | --- | --- |
| `GET /inventory/availability` | `stockItemId` or `sku` | one availability item |
| `POST /inventory/availability/bulk` | `{ stockItemIds: [...] }` **or** `{ skus: [...] }`, max 100 | `{ items: [{stockItemId,sku,available,inStock}] }` |

The bulk body is an object with exactly one of the two arrays.

## Carts

A cart is created with `POST /carts` and afterwards addressed by its **`id`**.
Line items are **replaced**, never merged: every `PATCH` carries the complete list.

### `POST /carts` → `201`

```json
{ "ok": true, "data": { "id": "cart_1", "items": [], "couponCode": null, "expiresAt": "…", "cartToken": "…" } }
```

The response key is `id`. The one-time `cartToken` cannot be retrieved again; the
storefront seals `{ cartId: id, cartToken, expiresAt }` into `tasnim_cart`.

### `GET /carts/{cartId}`

Returns the cart (`id`, `items[{stockItemId,quantity}]`, `couponCode`, `expiresAt`) and,
once it has items, a `quote` block (`currency`, `subtotal`, `discount`, `items[]`,
`coupon`).

### `PATCH /carts/{cartId}`

```json
{ "items": [{ "stockItemId": "si_1", "quantity": 2 }], "couponCode": "EID10" }
```

- `items` — complete replacement list (max 50 lines); omit to leave items untouched.
- `couponCode` — string to set, `null` to clear.
- There is **no** `/carts/{cartId}/items` route; quantity changes are a full `PATCH`.

### Other cart calls

| Endpoint | Purpose |
| --- | --- |
| `POST /carts/{cartId}/validate` | Re-price against live catalogue and availability; returns the quote. Call before checkout. |
| `POST /carts/{cartId}/coupon` / `DELETE …/coupon` | Apply/clear a coupon (`{ code }`). |
| `POST /carts/{cartId}/merge` | `{ sourceCartId, sourceCartToken }` — guest cart into a customer cart; needs `X-Ecommerce-Customer-Token`. |
| `DELETE /carts/{cartId}` | Discard the cart. |

## Quotes, shipping, coupons, payment methods

- `POST /cart/quote` (aliases `/checkout/quote`, `/checkout/validate`) —
  `{ items: [{stockItemId, quantity}], couponCode?, deliveryDistrict? }` →
  `{ currency, subtotal, discount, deliveryCharge, total, coupon, items[] }`.
  `items` is required and comes from the server-side cart, never from the browser.
- `GET /shipping/methods` → `{ currency, deliveryChargeSource: 'STORE',
  defaultDeliveryCharge, groups[{id,name,priority,deliveryCharge,districts[]}] }`.
  Charges are owned by the connected store.
- `POST /shipping/quote` — `{ subtotal, district }` → `{ deliveryCharge, district, source, groupName }`.
- `GET /coupons`, `POST /coupons/validate` — `{ code, subtotal }` → validity/discount.
- `GET /payments/methods` → the methods enabled for the site (COD, bKash, SSLCommerz).
  The storefront offers **COD only** and never lets the customer pick a courier.

## Orders

### `POST /orders` (alias `/checkout`) → `201`

Headers: `Idempotency-Key` (8–120 chars, required). Rate limit: `checkout`.

```json
{ "items": [{ "stockItemId": "si_1", "quantity": 2 }],
  "customerName": "…", "customerPhone": "01712345678", "customerAltPhone": "…",
  "deliveryAddress": "…", "deliveryDistrict": "Dhaka", "deliveryUpazila": "…",
  "deliveryNote": "…", "paymentMethod": "COD", "externalOrderId": "WEB-…",
  "purchaseEventId": "…", "couponCode": "EID10" }
```

Response: `code`, `status`, `statusLabel`, `paymentMethod`, `paymentStatus`,
`subtotal`, `discount`, `deliveryCharge`, `customerCollectable`, `purchaseEventId`,
`items[]`, plus timestamps. Totals are computed by BMS; the storefront never sends or
trusts browser totals.

Errors: `400 IDEMPOTENCY_KEY_REQUIRED`, `409 CONFLICT`, `422 VALIDATION` (including
`STOCK_UNAVAILABLE`), `429` rate limit.

| Endpoint | Purpose |
| --- | --- |
| `GET /orders?page&pageSize` | Customer-scoped order list (`X-Ecommerce-Customer-Token`). |
| `GET /orders/{orderId}` | One customer order. |
| `GET /orders/{orderId}/tracking` | Tracking detail for a customer order. |
| `POST /orders/{orderId}/cancel` | `{ reason }` (5–500 chars). |
| `GET /orders/track?code&phone` (alias `/tracking/guest`) | Guest tracking. `404 ORDER_NOT_FOUND` for a bad code **or** phone; `429` when abused. |

## Customers

| Endpoint | Body | Response / notes |
| --- | --- | --- |
| `POST /customers/register` | `{ name, email, phone, password (≥10) }` | `{ customer, customerToken, expiresAt }` |
| `POST /customers/login` | `{ login, password }` | `{ customer, customerToken, expiresAt }` |
| `POST /customers/logout` | — | Revokes the customer token |
| `GET`/`PATCH /customers/me` | profile fields | Current customer |
| `POST`/`PUT`/`DELETE /customers/me/addresses[/{addressId}]` | `{ label?, addressLine, district, upazila?, postCode?, isDefault? }` | Saved addresses |
| `POST /customers/me/password` | `{ currentPassword, newPassword }` | Change password |
| `POST /customers/password-reset/request` | `{ email, resetPath? }` | `202`, always generic |
| `POST /customers/password-reset/confirm` | `{ token, password }` | Completes the reset |

## Wishlist

| Endpoint | Body | Response |
| --- | --- | --- |
| `GET /wishlist` | — | `{ wishlist: { id, items[] } \| null, guestToken: string \| null }` |
| `POST /wishlist/items` | `{ productId }` | `201` `{ wishlist, guestToken }` |
| `DELETE /wishlist/items/{productId}` | — | Updated wishlist |
| `POST /wishlist/merge` | `{ guestToken }` | Guest list merged into the customer list |

An expired guest token answers `410 WISHLIST_EXPIRED`; the storefront starts a new list.
Items carry `productId`, `title`, `imageUrl`, `addedAt` (not prices).

## Content

| Endpoint | Notes |
| --- | --- |
| `GET /pages` | Published pages (`slug`, `title`, …) |
| `GET /pages/{slug}` | Server-sanitized HTML; supports `If-None-Match` → `304`; `404 NOT_FOUND` |
| `GET /banners` | Active banners within their schedule; optional `placement` filter (e.g. `HOME_HERO`) |
| `GET /locations?district` | Bangladesh district/upazila data for checkout |

## Analytics and feeds

- `GET /tracking/config` → publishable identifiers and enabled events.
- `POST /tracking/events` and `/tracking/events/batch` → `202`.
  Body: `{ platform: 'meta'|'google'|'tiktok', event_name, event_id, event_time?,
  page_url?, referrer?, value?, currency?, search_string? }`; the batch form is
  `{ events: [...] }` with 1–100 events. A browser key may not claim `Purchase` or
  carry order/customer identifiers, and `page_url` must be on the configured origin.
- `POST /tracking/heartbeat` → `202`, body `{ visitorId, sessionId }` (random ids,
  16–128 chars, `[A-Za-z0-9_-]`), origin-checked.
- `GET /feeds/meta` → Meta product CSV feed gated by `ec_feed_…`. **This is not a
  sitemap**: no product sitemap endpoint exists, so `/sitemap.xml` pages
  `GET /catalog/products?pageSize=100`.

## Rate limits and errors

BMS applies named limits (`checkout`, `guest-tracking`, …) and answers `429` with a
`Retry-After`. The storefront treats a `429` as retryable **only** where a retry is
safe (idempotent reads); order creation is never retried blindly, the idempotency key
makes an identical retry return the original order.

Common codes: `UNAUTHENTICATED` (401), `CART_TOKEN_REQUIRED` (401), `FORBIDDEN` (403),
`NOT_FOUND` (404), `ORDER_NOT_FOUND` (404), `CONFLICT` (409), `VALIDATION` (422),
`STOCK_UNAVAILABLE` (422), `IDEMPOTENCY_KEY_REQUIRED` (400), `INTEGRATION` (502).

## Out of scope for the storefront

Payment-gateway endpoints (`POST /payments/bkash*`, `POST /payments/sslcommerz*`, the
provider callbacks and IPN) are provider-visible and are never called from this
storefront, which supports cash on delivery only.
