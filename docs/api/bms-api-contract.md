# BMS Ecommerce API — the contract this storefront implements

This document is the standalone description of the BMS surface the storefront relies on. It
is written so that a backend engineer can implement BMS from this file alone, and so that a
future maintainer can see exactly what the storefront assumes.

**Scope discipline.** Only endpoints listed here are called. In particular the storefront
never calls `/payments/bkash*`, `/payments/sslcommerz*`, provider callbacks, or any courier
selection endpoint. Where the source specification was silent about a field, this document
says so explicitly and the storefront treats the field as optional.

---

## 1. Transport

| Property | Value |
| --- | --- |
| Base URL | `<BMS_API_BASE_URL>`, already including the version segment, e.g. `https://bms.example.com/api/ecommerce/v1` |
| Content type | `application/json; charset=utf-8` on every request with a body |
| Auth | `Authorization: Bearer <BMS_API_KEY>` on every request except publishable tracking calls |
| Timeouts | 12 s default (`BMS_TIMEOUT_MS`), enforced client-side with `AbortSignal` |
| Retries | Safe reads (GET) retry once on network error/5xx; writes are never auto-retried — their idempotency keys make a *manual* retry safe instead |
| Size cap | Responses above 2 MB are rejected rather than parsed |
| Correlation | The storefront sends no correlation header (not part of the spec); it logs its own `requestId` per call |

### Response envelope

Success:

```json
{ "ok": true, "data": { /* operation-specific */ } }
```

Failure:

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION",
    "message": "Human readable summary",
    "fieldErrors": { "customerPhone": "Enter a valid mobile number." }
  }
}
```

`fieldErrors` values may be a string or an array of strings. Unknown extra keys inside
`error` are tolerated (`loose` parsing) so BMS can add context without breaking clients.

### Error codes the storefront understands

| `code` | Typical status | Storefront behaviour |
| --- | --- | --- |
| `VALIDATION` | 400 / 422 | Surface `fieldErrors` on the matching form fields |
| `UNAUTHENTICATED` | 401 | Customer session expires → sign-in prompt; API key issues → 503 to the shopper |
| `FORBIDDEN` | 403 | Treated as unavailable, message stays generic |
| `NOT_FOUND` | 404 | `notFound()` for pages, empty state for lists |
| `CONFLICT` | 409 | Surfaces as `CONFLICT` ("that already exists" / "state changed") |
| `RATE_LIMITED` | 429 | 429 to the browser with `Retry-After` |
| `INTERNAL` | 5xx | 503 `UNAVAILABLE`, retryable |
| anything else | — | Mapped to `UNKNOWN`; the raw code never reaches the browser |

---

## 2. Authentication and capability tokens

There are three kinds of credential.

1. **API key** — a site-wide secret (`ec_live_…` / `ec_test_…`) sent as a Bearer token from
   the server. It authorises catalogue reads and cart creation.
2. **Capability tokens** — issued by BMS when a cart, customer session or wishlist is
   created. They are sent in dedicated headers and are required for that resource:

   | Resource | Request header |
   | --- | --- |
   | Cart | `X-Cart-Token: <cartToken>` |
   | Customer | `X-Customer-Token: <customerToken>` |
   | Wishlist | `X-Wishlist-Token: <wishlistToken>` |

   The storefront stores each token in an AES-GCM sealed, HttpOnly cookie and never renders
   it into HTML.
3. **Publishable tracking key** — an optional, non-secret key used only for
   `POST /tracking/events|batch|heartbeat`. It is configured as `BMS_TRACKING_PUBLIC_KEY` and
   sent as `Authorization: Bearer <key>`; when absent the storefront skips forwarding.

Guest checkout uses the API key plus the cart capability; a signed-in shopper adds the
customer capability. BMS decides whether guest checkout is permitted (`GET /site`).

---

## 3. Endpoints

Amounts are decimal strings. `id` fields are opaque strings. Timestamps are ISO-8601 UTC.

### 3.1 System and site

#### `GET /health`

Liveness of the BMS API itself.

```json
{ "ok": true, "data": { "status": "ok" } }
```

Used only by `GET /api/health?deep=1`; not used for page rendering.

#### `GET /site`

Store configuration and branding. Cached 300 s.

```json
{
  "ok": true,
  "data": {
    "name": "Tasnim",
    "slug": "tasnim",
    "logoUrl": "https://cdn.example.com/tasnim/logo.svg",
    "contactEmail": "hello@tasnim.example",
    "contactPhone": "01700000000",
    "currency": "BDT",
    "codEnabled": true,
    "guestCheckoutEnabled": true,
    "seoTitle": "Tasnim — The art of elegance",
    "seoDescription": "Women's shoes and bags, delivered across Bangladesh.",
    "publicBaseUrl": "https://tasnim.example",
    "tracking": {
      "metaPixelId": "1234567890",
      "googleMeasurementId": "G-XXXXXXX",
      "tiktokPixelId": "CXXXXXXXXXXXXXXXX"
    }
  }
}
```

Rules the storefront enforces from this payload:

- `codEnabled !== true` ⇒ checkout refuses to create an order (`COD_DISABLED`) regardless of
  what the page shows.
- `guestCheckoutEnabled === false` ⇒ checkout requires a customer session (`AUTH_REQUIRED`).
- Analytics IDs come from here, **not** from environment variables. `NEXT_PUBLIC_*` pixel IDs
  exist only as a documented fallback for environments where BMS has not configured them.
- If BMS is unreachable the storefront renders brand defaults with `codEnabled: false`, so a
  BMS outage can degrade the catalogue but can never silently accept orders.

**Uncertainty:** the spec did not define `tracking` inside `/site` versus
`/tracking/config`. The storefront reads `/tracking/config` for pixels and treats the site
field as a fallback.

### 3.2 Locations

#### `GET /locations`

All delivery districts.

```json
{ "ok": true, "data": { "districts": [ { "name": "Dhaka", "upazilas": ["Gulshan", "Banani"] } ] } }
```

#### `GET /locations?district=Dhaka`

```json
{ "ok": true, "data": { "district": "Dhaka", "upazilas": ["Gulshan", "Banani"] } }
```

Upazilas are optional per district; the checkout form allows a free choice but sends only
values BMS listed when they exist.

### 3.3 Catalogue

#### `GET /catalog/products`

Query parameters: `q`, `category`, `brand`, `inStock`, `minPrice`, `maxPrice`, `sort`
(`featured|newest|price_asc|price_desc|title`), `page`, `perPage`.

```json
{
  "ok": true,
  "data": {
    "products": [ /* product card shape, see below */ ],
    "pagination": { "page": 1, "perPage": 24, "total": 96, "totalPages": 4 }
  }
}
```

Card shape (subset every field is optional except `id`, `title`, `slug`):

```json
{
  "id": "prod_heels_aria",
  "title": "Aria pointed heel",
  "slug": "aria-pointed-heel",
  "category": "Heels",
  "categorySlug": "heels",
  "brand": "Tasnim Atelier",
  "brandSlug": "tasnim-atelier",
  "imageUrl": "https://cdn.example.com/…/heels-nude.jpg",
  "images": [ { "url": "…", "alt": "…" } ],
  "variants": [
    {
      "id": "prod_heels_aria_si_36",
      "sku": "ARIAPOINTEDHEEL-36",
      "title": "Aria pointed heel — 36",
      "variant": "36",
      "price": "3200.00",
      "listPrice": "3800.00",
      "sellingPrice": "3800.00",
      "discountPrice": "3200.00",
      "onSale": true,
      "available": 3,
      "inStock": true,
      "attributes": [ { "attribute": "Size", "value": "36" } ]
    }
  ]
}
```

Semantics the storefront depends on:

- `price` is the payable price. `sellingPrice`/`listPrice` describe the original price, and
  `discountPrice` the reduced one; the mapper takes the **lowest payable** price across
  variants for `priceFrom` and the **highest** non-discounted price for the compare-at value.
- `available` is the number a shopper may add. `inStock` is a convenience boolean; if the two
  disagree the storefront trusts `available`.
- Variant `id` is the **stock item id** and is the only identifier ever sent for cart and
  order lines.
- A variant `imageUrl` overrides the product image when that variant is selected.

#### `GET /catalog/products/{idOrSlug}`

```json
{
  "ok": true,
  "data": {
    "product": {
      "id": "prod_heels_aria",
      "title": "Aria pointed heel",
      "slug": "aria-pointed-heel",
      "shortDescription": "A sculpted heel in soft nude leather.",
      "descriptionHtml": "<p>…</p>",
      "specifications": [ { "label": "Upper", "value": "Lambskin" } ],
      "variants": [ /* as above */ ],
      "images": [ { "url": "…", "alt": "…" } ],
      "seo": { "title": "…", "description": "…", "canonicalUrl": "…" },
      "social": { "imageUrl": "…" },
      "attributes": [ { "name": "Size", "values": [ { "value": "36", "available": true } ] } ]
    }
  }
}
```

`descriptionHtml` is untrusted HTML; the storefront sanitises it with an allow-list before
rendering. `specifications` and `social` are optional.

#### `GET /catalog/products/{id}/related?limit=4`

```json
{ "ok": true, "data": { "products": [ /* card shape */ ] } }
```

#### `GET /catalog/categories`

```json
{ "ok": true, "data": { "categories": [
  { "id": "cat_heels", "name": "Heels", "slug": "heels", "description": "…", "imageUrl": "…", "productCount": 6 }
] } }
```

#### `GET /catalog/brands`

```json
{ "ok": true, "data": { "brands": [ { "id": "b1", "name": "Tasnim Atelier", "slug": "tasnim-atelier" } ] } }
```

#### `GET /catalog/search/suggestions?q=heel&limit=8`

```json
{ "ok": true, "data": { "suggestions": [
  { "kind": "product", "label": "Aria pointed heel", "slug": "aria-pointed-heel", "imageUrl": "…", "price": "3200.00" },
  { "kind": "category", "label": "Heels", "slug": "heels" }
] } }
```

Never cached: search terms are personal and unbounded.

#### `GET /catalog/products/{id}/reviews?page=1&perPage=10`

```json
{
  "ok": true,
  "data": {
    "reviews": [
      { "id": "rev_1", "rating": 5, "title": "Beautiful", "body": "…",
        "authorName": "Nusrat", "verifiedPurchase": true, "createdAt": "2026-11-02T10:00:00Z" }
    ],
    "summary": {
      "averageRating": 4.6,
      "reviewCount": 12,
      "breakdown": { "5": 9, "4": 3, "3": 0, "2": 0, "1": 0 }
    },
    "pagination": { "page": 1, "totalPages": 2 }
  }
}
```

Only approved reviews are returned by BMS. The storefront renders `aggregateRating` in
JSON-LD **only** when `reviewCount > 0` and `averageRating` is present.

### 3.4 Inventory

#### `GET /inventory/availability?stockItemId=…` (also accepts `sku`)

```json
{ "ok": true, "data": { "stockItemId": "…", "available": 3, "inStock": true } }
```

#### `POST /inventory/availability/bulk`

```json
{ "stockItemIds": ["…", "…"] }
→ { "ok": true, "data": { "items": [ { "stockItemId": "…", "available": 3, "inStock": true } ] } }
```

Both are `no-store`: availability is a purchase control, never a cacheable page.

### 3.5 Cart

A cart is created by `POST /carts` and then addressed by id, authorised with `X-Cart-Token`.

#### `POST /carts`

```json
→ { "ok": true, "data": { "cartId": "cart_…", "cartToken": "ct_…", "expiresAt": "2027-01-28T19:45:50.252Z" } }
```

The storefront seals `{ cartId, cartToken, expiresAt }` into the `tasnim_cart` cookie.

#### `GET /carts/{cartId}`

```json
{
  "ok": true,
  "data": {
    "cart": {
      "cartId": "cart_…",
      "items": [ { "stockItemId": "…", "quantity": 1 } ],
      "couponCode": null,
      "quote": {
        "currency": "BDT",
        "subtotal": "3200.00",
        "discount": "0.00",
        "deliveryCharge": null,
        "total": null,
        "items": [
          { "stockItemId": "…", "quantity": 1, "unitPrice": "3200.00", "lineTotal": "3200.00",
            "available": 3, "sufficient": true, "title": "Aria pointed heel", "variant": "36", "sku": "…", "imageUrl": "…" }
        ]
      }
    }
  }
}
```

`quote.items[].sufficient === false` means the requested quantity exceeds available stock.
Presentation fields (`title`, `variant`, `sku`, `imageUrl`) in the quote are display-only.

#### `PATCH /carts/{cartId}`

```json
{ "items": [ { "stockItemId": "…", "quantity": 2 } ] }
```

Sending `quantity: 0` removes a line. The storefront always sends the **full** item list it
believes is current, derived from the server cart it just read.

#### `DELETE /carts/{cartId}`

Empties/releases the cart. The storefront uses it only when a shopper explicitly clears the
bag; after an order the capability is simply discarded locally.

#### `POST /carts/{cartId}/validate`

```json
→ { "ok": true, "data": { "items": [ { "stockItemId": "…", "quantity": 1, "available": 3, "sufficient": true } ] } }
```

Called immediately before order creation. Any `sufficient: false` aborts with
`STOCK_UNAVAILABLE` before BMS ever sees an order.

#### `POST /carts/{cartId}/coupon`

```json
{ "code": "EID10" }
```

#### `DELETE /carts/{cartId}/coupon`

Both return the refreshed cart. An invalid coupon is a `VALIDATION` error with a shopper-safe
message.

#### `POST /carts/{cartId}/merge`

Used when a guest signs in: the guest cart is merged into the customer's cart.

```json
{ "cartToken": "ct_…" }
```

### 3.6 Checkout quote

#### `POST /cart/quote`

```json
{ "deliveryDistrict": "Dhaka", "couponCode": "EID10" }
→ { "ok": true, "data": { "quote": {
      "currency": "BDT", "subtotal": "3200.00", "discount": "320.00",
      "deliveryCharge": "80.00", "total": "2960.00",
      "coupon": { "code": "EID10", "valid": true },
      "items": [ … ]
} } }
```

The storefront sends `deliveryDistrict` only (plus a coupon code when the cart already has
one). It never sends a subtotal, a delivery charge or a total — those are outputs, not inputs.

### 3.7 Shipping, coupons, payment methods

These exist in the contract but are used cautiously:

- `GET /shipping/methods`, `POST /shipping/quote` — available in the client registry, **not
  used by checkout**, because BMS returns the authoritative charge in `/cart/quote` and
  `/orders`. Courier selection is never offered to the shopper.
- `GET /coupons`, `POST /coupons/validate` — optional; the cart's own coupon endpoint is the
  one the UI calls.
- `GET /payments/methods` — read only to confirm the COD method is enabled. No payment
  provider endpoint is ever called, and no other method is offered.

### 3.8 Orders

#### `POST /orders`

Headers: `Idempotency-Key: <8–120 chars>` (required), `X-Cart-Token` (guest cart).

```json
{
  "items": [ { "stockItemId": "…", "quantity": 1 } ],
  "customerName": "Nusrat Jahan",
  "customerPhone": "01712345678",
  "customerAltPhone": "01912345678",
  "deliveryAddress": "House 12, Road 5, Gulshan 1",
  "deliveryDistrict": "Dhaka",
  "deliveryUpazila": "Gulshan",
  "deliveryNote": "Call before delivery",
  "paymentMethod": "COD",
  "couponCode": "EID10",
  "externalOrderId": "WEB-A1B2C3D4E5F6",
  "purchaseEventId": "pur_A1B2C3D4E5F6"
}
```

Response:

```json
{
  "ok": true,
  "data": {
    "order": {
      "id": "ord_…", "code": "ORD-001042",
      "status": "PROCESSING", "statusLabel": "Order processing",
      "paymentMethod": "COD", "paymentStatus": "UNPAID",
      "currency": "BDT",
      "subtotal": "3200.00", "discount": "320.00", "deliveryCharge": "80.00",
      "customerCollectable": "2960.00", "total": "2960.00",
      "createdAt": "2026-12-29T19:45:52.576Z",
      "items": [ { "id": "ol_1", "title": "Aria pointed heel", "variant": "36", "sku": "…",
                   "quantity": 1, "unitPrice": "3200.00", "lineTotal": "3200.00", "status": "PROCESSING", "imageUrl": "…" } ],
      "customerName": "Nusrat Jahan",
      "customerPhone": "01712345678",
      "deliveryAddress": "House 12, Road 5, Gulshan 1",
      "deliveryDistrict": "Dhaka",
      "deliveryUpazila": "Gulshan",
      "deliveryNote": "Call before delivery"
    }
  }
}
```

**Idempotency semantics the storefront relies on:**

| Situation | Expected BMS behaviour |
| --- | --- |
| Same key, same body | Return the **original** order (200), never create a second one |
| Same key, different body | `409 CONFLICT` — the storefront surfaces a generic retry message |
| Missing/invalid key | `400/422 VALIDATION` |

Key constraints honoured by the storefront: 8–120 characters, character set `[A-Za-z0-9_-]`,
stable across retries, never reused for a different payload. The generated key is
`ck_` + 64 hex characters (67 total).

Only documented fields are sent. Prices, totals, delivery charges and any courier choice are
deliberately absent so a modified browser payload cannot influence the amount charged.

#### `GET /orders?page=1&perPage=10`

Customer-scoped order list (requires `X-Customer-Token`).

```json
{ "ok": true, "data": { "orders": [ { "id": "…", "code": "ORD-…", "status": "…", "statusLabel": "…",
  "total": "2960.00", "createdAt": "…", "itemCount": 1 } ],
  "pagination": { "page": 1, "totalPages": 1 } } }
```

#### `GET /orders/{id}` and `GET /orders/{id}/tracking`

```json
{
  "ok": true,
  "data": {
    "id": "ord_…", "code": "ORD-001042",
    "status": "PROCESSING", "statusLabel": "Order processing",
    "paymentMethodLabel": "Cash on Delivery", "paymentStatusLabel": "Cash due on delivery",
    "subtotal": "3200.00", "discount": "0.00", "deliveryCharge": "80.00",
    "customerCollectable": "3280.00", "currency": "BDT",
    "createdAt": "…", "updatedAt": "…",
    "items": [ … ],
    "tracking": { "provider": "Pathao", "trackingCode": "PAT123", "trackingUrl": "https://…", "status": "IN_TRANSIT" },
    "timeline": [ { "status": "PROCESSING", "label": "Order processing", "scope": "ORDER", "at": "…" } ],
    "courierStatusLabel": "In transit"
  }
}
```

`tracking` and `timeline` are optional. The storefront renders a courier block only when a
`trackingCode` exists, and never links to a non-https tracking URL.

#### `POST /orders/{id}/cancel`

```json
{ "reason": "Ordered by mistake" }
→ { "ok": true, "data": { "cancelled": true, "status": "CANCELLED" } }
```

The storefront shows the cancel affordance only while the customer-facing status is before
shipping, and treats a BMS rejection as the final word.

#### `GET /orders/track?code=ORD-001042&phone=01712345678`

Guest lookup. `code` and `phone` are query parameters on the BMS side; the storefront's own
endpoint takes a POST so the phone number never enters our URLs or logs.

Wrong code and wrong phone must be indistinguishable: both return `404 NOT_FOUND`, which the
storefront renders as "We could not find an order with those details."

### 3.9 Customers

| Endpoint | Body | Notes |
| --- | --- | --- |
| `POST /customers/register` | `{ name, email, phone, password }` | Returns `{ customer, token }` |
| `POST /customers/login` | `{ email, phone, password }` | Exactly one identifier; returns `{ customer, token }` |
| `POST /customers/logout` | — | Idempotent |
| `GET /customers/me` | — | Returns `{ customer }` incl. addresses |
| `PATCH /customers/me` | `{ name?, email?, phone?, altPhone? }` | Partial update |
| `POST /customers/me/password` | `{ currentPassword, newPassword }` | Invalidates other sessions |
| `GET/POST /customers/me/addresses` | `{ label?, addressLine, district, upazila?, postCode?, isDefault? }` | |
| `PUT/DELETE /customers/me/addresses/{id}` | as above | |
| `POST /customers/password-reset/request` | `{ email }` | Always 200 for privacy (no account enumeration) |
| `POST /customers/password-reset/confirm` | `{ token, password }` | |

`customer` shape:

```json
{ "id": "cus_…", "name": "Nusrat Jahan", "email": "…", "phone": "01712345678", "altPhone": null,
  "addresses": [ { "id": "adr_1", "label": "Home", "addressLine": "…", "district": "Dhaka",
                   "upazila": "Gulshan", "postCode": "1212", "isDefault": true } ] }
```

### 3.10 Wishlist

| Endpoint | Body | Headers |
| --- | --- | --- |
| `GET /wishlist` | — | `X-Wishlist-Token` when known |
| `POST /wishlist/items` | `{ productId }` | `X-Wishlist-Token` |
| `DELETE /wishlist/items/{productId}` | — | `X-Wishlist-Token` |
| `POST /wishlist/merge` | `{ wishlistToken }` | `X-Customer-Token` |

```json
{ "ok": true, "data": { "wishlistToken": "wl_…",
  "items": [ { "productId": "…", "title": "…", "slug": "…", "imageUrl": "…",
               "priceFrom": "3200.00", "inStock": true, "addedAt": "…" } ] } }
```

The first response carries `wishlistToken`; the storefront seals it into `tasnim_wishlist`.

### 3.11 Content

#### `GET /pages`

```json
{ "ok": true, "data": { "pages": [ { "slug": "privacy-policy", "title": "Privacy policy" } ] } }
```

#### `GET /pages/{slug}`

```json
{ "ok": true, "data": { "page": {
  "slug": "privacy-policy", "title": "Privacy policy", "content": "<h2>…</h2>",
  "seoTitle": "Privacy policy · Tasnim", "seoDescription": "…", "updatedAt": "…"
} } }
```

`content` is sanitised before render. A page title that already contains the store name is
emitted as an absolute `<title>` so the layout template does not duplicate it.

#### `GET /banners?placement=HOME_HERO`

```json
{ "ok": true, "data": { "banners": [ { "id": "bn_1", "title": "…", "imageUrl": "…",
  "mobileImageUrl": "…", "altText": "…", "ctaText": "Discover", "ctaUrl": "/products", "placement": "HOME_HERO" } ] } }
```

If no banner exists for the placement, the homepage falls back to the editorial hero — it does
not invent a promotion.

### 3.12 Tracking

#### `GET /tracking/config`

```json
{ "ok": true, "data": { "metaPixelId": "…", "googleMeasurementId": "…", "tiktokPixelId": "…" } }
```

Publishable values. Fetched server-side and passed to the client provider; never read from
`NEXT_PUBLIC_*` unless the environment fallback is explicitly configured.

#### `POST /tracking/events`, `POST /tracking/events/batch`, `POST /tracking/heartbeat`

Batch body:

```json
{ "events": [ { "name": "AddToCart", "payload": { "value": "3200.00", "currency": "BDT" },
                "consent": "granted", "occurredAt": "2026-12-29T19:45:00.000Z" } ] }
```

Authorised with the publishable tracking key. Only sent when the shopper granted analytics
consent. `Purchase` is sent exclusively from the server path after an order is confirmed.

---

## 4. Caching and conditional requests

- BMS may return `ETag`. The client stores it in memory per operation+URL and sends
  `If-None-Match` on the next call; `304 Not Modified` is returned to callers as
  `{ notModified: true }` and services fall back to their cached page data.
- `Cache-Control` is not trusted for private resources: cart, customer, wishlist, order
  tracking, availability and search are always fetched `no-store`.
- Per-endpoint revalidate windows are listed in [bms-caching.md](./bms-caching.md).

## 5. Things this contract does **not** include

- Online payments of any kind (bKash, SSLCommerz, cards) — neither endpoints nor UI.
- Courier selection by the shopper.
- Meta product-feed endpoints or a feed UI.
- Internal BMS concepts exposed to shoppers: store names, warehouses, stock cost, suppliers,
  courier accounts, internal status identifiers (e.g. `PRE_ORDER` renders as "Processing").
