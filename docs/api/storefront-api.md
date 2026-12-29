# Storefront API (our own route handlers)

These endpoints exist so the browser never needs a BMS credential. They live under
`src/app/api/**`, are same-origin only, and send `Cache-Control: no-store` plus
`X-Robots-Tag: noindex, nofollow`.

## Envelope

Success:

```json
{ "ok": true, "data": { … } }
```

Failure:

```json
{ "ok": false, "error": { "code": "VALIDATION", "message": "…", "fieldErrors": { "customerPhone": "…" }, "retryable": false } }
```

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION` | 422 | Body failed the strict schema; `fieldErrors` maps form fields |
| `NOT_FOUND` | 404 | Resource (or order code + phone) not found |
| `CONFLICT` | 409 | State changed (e.g. same idempotency key, different payload) |
| `CART_EXPIRED` | 409 | The cart capability is gone; ask the shopper to re-add |
| `STOCK_UNAVAILABLE` | 409 | Requested quantity no longer available |
| `SESSION_EXPIRED` | 401 | Customer session invalid |
| `AUTH_REQUIRED` | 401 | Sign-in required by site configuration |
| `COD_DISABLED` | 503 | Site has cash on delivery switched off |
| `RATE_LIMITED` | 429 | Includes `Retry-After` |
| `FORBIDDEN_ORIGIN` / `CSRF_FAILED` | 403 | Guard rejected the request |
| `UNAVAILABLE` | 503 | BMS unreachable/timeout; safe to retry |
| `UNKNOWN` | 500 | Unexpected; nothing internal is disclosed |

## Guards

Every mutation runs `guardMutation`:

1. **Origin** — if `Origin` is present it must equal the request origin or
   `SITE_URL` (runtime); `Sec-Fetch-Site` must be `same-origin`/`none`.
2. **CSRF** — `x-csrf-token` must equal the `tasnim_csrf` cookie (seeded by `proxy.ts`).
3. **Rate limit** — per IP, per scope, in memory.
4. **Body** — `readJson` enforces `application/json`, a 64 KB cap and a `.strict()` schema.

Reads use `guardRead` (rate limit only) and are still `no-store`.

## Cart

| Method & path | Body | Returns |
| --- | --- | --- |
| `GET /api/cart` | — | `{ cart: CartView \| null }` |
| `DELETE /api/cart` | — | `{ cart: null }` (releases the capability) |
| `POST /api/cart/items` | `{ stockItemId, quantity<=20, meta? }` | `{ cart }` |
| `PATCH /api/cart/items` | `{ stockItemId, quantity<=20 }` | `{ cart }` |
| `DELETE /api/cart/items` | `{ stockItemId }` | `{ cart }` |
| `POST /api/cart/coupon` | `{ code }` | `{ cart }` |
| `DELETE /api/cart/coupon` | — | `{ cart }` |

`CartView` (what the UI renders):

```json
{
  "cartId": "cart_…",
  "lines": [{ "stockItemId": "…", "quantity": 1, "title": "Aria pointed heel", "variant": "36",
              "sku": "…", "imageUrl": "…", "productSlug": "aria-pointed-heel",
              "unitPrice": "3200.00", "lineTotal": "3200.00", "available": 3, "sufficient": true }],
  "itemCount": 1,
  "totals": { "currency": "BDT", "subtotal": "3200.00", "discount": "0.00", "couponCode": null, "couponValid": null },
  "expiresAt": "…",
  "hasUnavailableItems": false
}
```

`meta` is limited to `title`, `variant`, `imageUrl`, `productSlug`, `sku`. Image URLs are
restricted to `http(s)` and non-private hosts; `meta` never carries a price.

## Checkout

| Method & path | Body | Returns |
| --- | --- | --- |
| `POST /api/checkout/quote` | `{ district?, couponCode? }` | `{ quote: { currency, subtotal, discount, deliveryCharge, total, items[], coupon } }` |
| `POST /api/checkout/order` | checkout form (below) | `{ order: { id, code, … } }` |

Order body (strict — unknown keys are rejected):

```json
{
  "customerName": "string 2–150",
  "customerPhone": "01[3-9]\\d{8} (normalised)",
  "customerAltPhone": "optional",
  "deliveryAddress": "string 3–500",
  "deliveryDistrict": "string",
  "deliveryUpazila": "optional",
  "deliveryNote": "optional ≤500"
}
```

The response is the BMS order projection. The route redirects the browser to
`/checkout/success?code=ORD-…`; the confirmation page reads the sealed last-order cookie
rather than re-fetching a guest order.

## Locations and availability

| Method & path | Notes |
| --- | --- |
| `GET /api/locations` | `?district=Dhaka` returns `{ district, upazilas }`; no district returns all districts |
| `POST /api/availability` | `{ stockItemIds: string[] }` (1–100) → `{ items: [{ stockItemId, sku?, available, inStock }] }`. POST so item ids stay out of URLs and logs; `no-store`, 90/min/IP |

## Search

`GET /api/search/suggestions?q=heel` → `{ suggestions: [{ kind, label, slug, imageUrl?, price? }] }`.
Rate limited to 90/min/IP; not cached.

## Wishlist

| Method & path | Body | Returns |
| --- | --- | --- |
| `GET /api/wishlist` | — | `{ items: WishlistItemView[], saved: boolean[] }` |
| `POST /api/wishlist` | `{ productId, action: 'add' \| 'remove' }` | `{ saved, items }` |

The wishlist token is created on first use and sealed; guests may keep a wishlist and it is
merged on sign-in when BMS supports the merge.

## Reviews

`POST /api/reviews` — `{ productId, productSlug, rating 1–5, title?, body 3–2000, authorName? }`.
Limit 6/min/IP. The response is always "received for moderation"; the storefront never
displays a review BMS has not approved.

## Tracking and consent

| Method & path | Body | Notes |
| --- | --- | --- |
| `POST /api/track-order` | `{ code, phone }` | Guest lookup; 6/min/IP; never reveals which half was wrong |
| `POST /api/tracking/event` | `{ events: [{ name, payload }] }` | Allow-listed names only, consent required, forwarded as one batch |
| `POST /api/consent` | `{ analytics, marketing }` | Seals the consent record for server-side gating |

Client event allow-list: `PageView`, `ViewContent`, `ViewCart`, `AddToCart`,
`RemoveFromCart`, `InitiateCheckout`, `AddShippingInfo`, `Search`, `Login`,
`CompleteRegistration`, `NewsletterSignup`. **`Purchase` is not accepted here.**

## Account

| Method & path | Body |
| --- | --- |
| `POST /api/account/register` | `{ name, email, phone, password ≥10 }` |
| `POST /api/account/login` | `{ login, password }` (`login` = email or phone) |
| `POST /api/account/logout` | — |
| `PATCH /api/account/profile` | `{ name?, email?, phone?, altPhone? }` |
| `POST /api/account/password` | `{ currentPassword, newPassword }` |
| `GET/POST /api/account/addresses` | list / `{ label?, addressLine, district, upazila?, postCode?, isDefault? }` |
| `PUT/DELETE /api/account/addresses/{id}` | as above / — |
| `POST /api/account/password-reset/request` | `{ email }` — always 200 (no account enumeration) |
| `POST /api/account/password-reset/confirm` | `{ token, password }` |
| `POST /api/account/orders/cancel` | `{ orderId, reason ≥5 }` |

## Health

| Method & path | Response |
| --- | --- |
| `GET /api/health` | `{ status: "ok" \| "misconfigured", checks: { environment } }`, `no-store`, 503 when config is invalid |
| `GET /api/health?deep=1` | Adds `checks.bms`; 503 `degraded` when BMS is unreachable |

The liveness form is what the container health check uses, so a BMS blip does not restart a
healthy container.


## Rate limiting

Every state-changing storefront endpoint runs the same guard: same-origin check →
CSRF double-submit → in-memory rate limit keyed by client address. The limiter is
**per process** (`src/lib/security/rate-limit.ts`), so with N replicas the effective
limit is N × the value below. BMS applies its own limits server-side; these only protect
the storefront's own route handlers.

| Scope | Limit | Window |
| --- | --- | --- |
| `checkout.order` | 8 | 60 s |
| `checkout.quote` | 90 | 60 s |
| `cart.add` | 90 | 60 s |
| `cart.update` / `cart.remove` | 120 | 60 s |
| `cart.delete` | 20 | 60 s |
| `cart.read` | 240 | 60 s |
| `account.login` | 8 | 60 s |
| `account.register` | 5 | 10 min |
| `account.password` | 6 | 10 min |
| `account.reset.request` | 5 | 15 min |
| `account.reset.confirm` | 8 | 15 min |
| `orders.track.guest` | 6 | 60 s |
| `reviews.submit` | 6 | 60 s |
| `tracking.event` | 120 | 60 s |
| `search.suggestions` | 90 | 60 s |
| `availability.read` | 90 | 60 s |

The client address comes from `X-Forwarded-For`, read `TRUSTED_PROXY_HOPS` entries from
the right (default 1). With no trusted forwarding information the limiter falls back to a
single shared bucket instead of trusting a spoofable header.
