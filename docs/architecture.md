# Architecture

## 1. What this system is

A single Next.js application that renders the Tasnim storefront and proxies every BMS
call. There is no second database, no queue, no background worker and no client-side
pricing logic. BMS is the only source of truth for the catalogue, the cart, the order and
the money.

```
        Browser (mobile-first, ~95% of traffic)
                 │  HTML / RSC payload, relative fetch()es only
                 ▼
┌──────────────────────────────────────────────────────────────────┐
│ Next.js (Node runtime, one container)                            │
│                                                                  │
│  React Server Components ──► features/*/service.ts (server-only)  │
│  Route handlers /api/*   ──►        │                            │
│                                     ▼                            │
│                            lib/bms/client.ts  (Zod + envelope)    │
│                                     │                            │
│  proxy.ts: CSP nonce + CSRF cookie   │                            │
└─────────────────────────────────────┼────────────────────────────┘
                                      │  Bearer BMS_API_KEY (server only)
                                      ▼
                          BMS Ecommerce API (external)
```

Two rules hold the design together:

1. **The private key never leaves the server.** No `NEXT_PUBLIC_BMS_*` variable exists, no
   BMS URL is exposed to the browser, and `src/lib/bms/*` imports `server-only` so a client
   component that imports it fails the build.
2. **BMS owns the numbers.** The storefront may display a total, but it never computes a
   payable amount. The cart quote, the checkout quote and the order response all come from
   BMS; the order endpoint is the only authority on what a shopper pays.

## 2. Layering

| Layer | Location | Responsibility | May do | Must not do |
| --- | --- | --- | --- | --- |
| Transport | `src/lib/bms/client.ts` | One HTTP client: auth, timeouts, retry of safe GETs, envelope parsing, structured logging | Call BMS | Know about React or business rules |
| Registry | `src/lib/bms/endpoints.ts` | Named operations (`catalog.products.list`, `orders.create`, …) with path, method, query and Zod schema | Declare endpoints | Contain presentation logic |
| Domain mapping | `src/lib/bms/mappers.ts` | Raw BMS payload → storefront view model; customer-facing status labels | Rename, flatten, hide internals | Invent values, compute totals |
| Services | `src/features/*/service.ts` | Orchestration: read cookies, call endpoints, combine, degrade gracefully | Compose calls | Import React |
| Sessions | `src/lib/session/*` | Sealed cookies for cart/customer/wishlist/checkout/consent | Persist capability tokens | Store personal data in plain text |
| HTTP surface | `src/app/api/**/route.ts` | Browser-facing mutations and reads | Validate, rate limit, call services | Leak BMS errors or internals |
| UI | `src/app/**/page.tsx`, `src/components/*` | RSC pages, client islands | Render, call our own API | Call BMS, compute prices |

Every BMS read passes through a **declared cache policy** (`src/lib/bms/cache.ts`). A read
that has no policy does not compile: the type is required by `bmsRequest`. Private reads
(cart, customer, wishlist, order tracking, search) are explicitly `NO_STORE`.

## 3. Request flows

### 3.1 Anonymous catalogue read

```
GET /products?category=heels
  └─ app/products/page.tsx (RSC, revalidate 60)
       └─ features/catalog/service.getCatalogue()
            └─ bmsRequest({ operation: 'catalog.products.list', cache: productList })
                 └─ BMS GET /catalog/products?…        (cached 60s, tag bms:products)
       └─ features/cart/service.getCartBadgeCount()  (cookie read only)
```

The header's cart badge comes from a non-sensitive `tasnim_cart_count` cookie written when
the shopper last mutated the cart, so the shell never blocks on BMS.

### 3.2 Add to cart (browser mutation)

```
POST /api/cart/items  { stockItemId, quantity, meta }
  ├─ guardMutation: same-origin check → CSRF double-submit → rate limit
  ├─ readJson: strict Zod body, 64 KB cap
  ├─ features/cart/service.addItem()
  │    ├─ no cart cookie yet → POST /carts (BMS returns { id, cartToken })
  │    ├─ PATCH /carts/:id { items: [complete list] } with X-Ecommerce-Cart-Token
  │    └─ seal { cartId, cartToken } into tasnim_cart (HttpOnly, 30 days)
  └─ apiOk({ cart })        + Set-Cookie: tasnim_cart, tasnim_cart_count
```

`meta` is presentation only — title, variant label, image path, slug, sku — validated and
sanitised (only http/https, no private hosts). It is never used for price or stock.

### 3.3 Checkout (cash on delivery)

```
POST /api/checkout/quote { district }
  └─ BMS POST /cart/quote                → subtotal, discount, deliveryCharge, total

POST /api/checkout/order { customerName, customerPhone, … , district }
  ├─ guardMutation (origin, CSRF, 8/min/IP)
  ├─ GET /site → COD enabled?              (503 COD_DISABLED otherwise)
  ├─ customer session or guest checkout allowed?
  ├─ derive detailsHash from normalised details
  ├─ a completed attempt with the same detailsHash? → return that order  (replay)
  ├─ POST /carts/:id/validate              (409 STOCK_UNAVAILABLE if insufficient)
  ├─ build payload: items + details only — no prices, no totals, no courier
  ├─ idempotencyKey = 'ck_' + sha256(cartId + '|' + sha256(canonical payload))
  ├─ POST /orders  with Idempotency-Key (67 chars, stable)
  ├─ seal last order for the confirmation page (30 min)
  ├─ seal completed attempt { key, bodyHash, detailsHash, orderCode }
  └─ clear the cart cookie (the cart capability is consumed)
```

Why the key is derived rather than random: two concurrent taps of "Place order" compute
the same key from the same cart and the same details, so they cannot create two orders even
if the first response has not arrived yet. A retry after a lost response reuses the key, and
BMS replays its stored order. A genuinely different attempt — different items, quantity,
address or coupon — derives a different key. This is documented in
[features/cart-and-checkout.md](./features/cart-and-checkout.md#idempotency).

### 3.4 Tracking reads and analytics writes

`POST /api/track-order` keeps the phone number out of URLs, logs and referrers. Analytics
events go to `POST /api/tracking/event`, which drops them unless consent is `granted` and
forwards one batch to BMS with the publishable tracking key. `Purchase` is only ever sent
from the order service, server-side.

## 4. Rendering and caching strategy

- **RSC by default.** Client components are limited to things that need interaction: the
  purchase panel, cart mutation UI, checkout form, account forms, search dialog, consent
  banner and analytics glue.
- **Static where honest.** Policy pages, `/about`, `/contact` and the catalogue shell are
  ISR; product and category pages use `revalidate` + on-demand tags.
- **Dynamic where personal.** `/cart`, `/checkout`, `/account/*`, `/wishlist`,
  `/track-order` and `/search` are `force-dynamic` and `noindex`.
- **Streaming.** Each route group has a `loading.tsx` skeleton that matches the eventual
  layout, so the first paint never shifts.
- **Prefetching is targeted.** Only the first two to four above-the-fold product cards opt
  into `prefetch`; grids do not prefetch indiscriminately.
- Per-endpoint cache values and the reasoning behind each are in
  [api/bms-caching.md](./api/bms-caching.md).

## 5. Security model

| Concern | Control |
| --- | --- |
| Credential exposure | `BMS_API_KEY` read only by `lib/bms/env.ts`; `server-only` guards; no `NEXT_PUBLIC_*` BMS variables |
| XSS | Strict CSP with per-request nonce and `strict-dynamic` (`src/proxy.ts`); all CMS/description HTML sanitised with an allow-list before render; JSON-LD `<` escaped |
| CSRF | Double-submit cookie (`tasnim_csrf`) checked against `x-csrf-token`, plus same-origin/`Sec-Fetch-Site` check on every mutation |
| Clickjacking | `frame-ancestors 'none'` and `X-Frame-Options: DENY` |
| Open redirects | `next` parameters must start with `/` and not `//` |
| Session forgery | Cart, customer, wishlist and checkout cookies are AES-GCM sealed with `SESSION_SECRET`; tampering yields `null` |
| Enumeration | Login and guest tracking return identical responses for unknown credentials/orders |
| Abuse | In-memory per-IP rate limits per scope (mutations), read limits on search/availability |
| Data leakage | Route handlers map BMS errors through `apiError()`; stack traces, upstream payloads and internal statuses never cross the boundary |
| PII in logs | The BMS client logs operation, route, status and duration only — never query strings, bodies or tokens |

CSP notes: `connect-src` allows `https:` because pixels and BMS-proxied calls may resolve
through our own origin; `img-src` allows `https:` for catalogue media; `style-src` needs
`'unsafe-inline'` for Next's inline styles. Scripts are nonce-based with `strict-dynamic`.

## 6. Directory map

```
src/
  app/                     routes: pages, route handlers, sitemap, robots, OG image
    (content pages)        /about, /contact, /privacy-policy, /shipping-policy, …
    pages/[slug]           generic CMS renderer (redirects known slugs to their canonical URL)
  components/
    ui/                    primitives: button, input, select, dialog, accordion, toast, price…
    layout/                header, mobile tab bar, footer, providers, cart-count sync
    catalog/               product card/grid, filters, gallery, purchase panel, reviews
    cart/ checkout/ account/ orders/ wishlist/ content/ search/ analytics/ seo/
  config/                  brand, commercial (display-only copy), content routes
  features/                one folder per domain: types, service, schema, helpers
  lib/
    bms/                   client, endpoints, schemas, mappers, cache, env, errors
    session/               sealed cookie helpers for each capability
    security/              sealed-cookie, rate-limit
    seo/                   metadata builder, JSON-LD, sanitiser
    api/                   responses, guards, fetch client, public errors
    analytics/             event types, server-side forwarding, client consent store
    ui/                    tiny zustand cart badge store
    utils/ site.ts
  proxy.ts                 CSP nonce + CSRF cookie seeding
mocks/bms/                 a complete BMS mock (fixtures + server) for local work and tests
tests/                     unit (vitest) and e2e (playwright, api + browser projects)
docs/                      this documentation set
```

## 7. Decisions worth knowing

- **No TanStack Query.** The only frequently-refetched data are suggestions and
  availability, both of which are simpler as abortable `fetch` calls in an effect. A query
  cache would duplicate server state we deliberately keep on the server.
- **zustand for the cart badge only.** One number needs to update across the header, the tab
  bar and the cart page after a mutation; a 20-line store does that without ceremony.
- **Sealed cookies instead of a session store.** BMS issues capability tokens
  (cart/customer/wishlist). We keep them in AES-GCM sealed cookies, so there is no server
  session table to operate and nothing to leak from a database.
- **Status labels are mapped, not passed through.** Internal states such as `PRE_ORDER`
  render as "Processing"; the raw identifier never reaches the DOM.
- **Money is a string end to end.** Formatting happens once, in `formatMoney`; comparisons
  and percentages use `BigInt` minor units.
- **No online payment, no courier picker.** `/payments/bkash*` and `/payments/sslcommerz*`
  are not implemented or called; the only payment method is `COD`, and courier selection is
  BMS's business.

## 8. Failure behaviour

| Failure | What the shopper sees |
| --- | --- |
| BMS unreachable during a catalogue read | Cached page if present; otherwise the designed empty state, never a stack trace |
| BMS unreachable during checkout | 503 with "We could not place your order" and a safe retry path (same idempotency key) |
| Stock changed between cart and order | 409 `STOCK_UNAVAILABLE`, with a link back to the bag |
| COD disabled by BMS | 503 `COD_DISABLED`; checkout explains and offers contact |
| Cart expired | 409 `CART_EXPIRED`; bag is re-created on next add |
| Rate limited | 429 with `Retry-After`; the form re-enables after the wait |
| Lost order response | Retry returns the original order (same code, same id) |

## 9. Performance targets

- LCP < 2 s on a 4G phone: hero uses a preloaded, sized image; fonts are self-hosted with
  `display: swap` and a metric-compatible fallback.
- INP < 150 ms: no client component wraps a whole page; interaction work is local to the
  island that owns it.
- CLS < 0.05: every image has intrinsic dimensions, skeletons mirror final layout, and the
  mobile tab bar reserves space via `--bottom-nav-height`.
- Lighthouse targets: performance ≥ 95, accessibility ≥ 95, SEO ≥ 95 on mobile. These are
  targets to be re-verified with Lighthouse against a production build; they are not
  claimed as measured here.

## 10. Known gaps and assumptions

These are deliberate, documented degradations — not silent guesses:

1. **Partially specified BMS fields.** Where the contract did not name a field (for example
   optional order tracking metadata), the mapper treats it as optional and renders nothing
   rather than inventing a value.
2. **No server-side cart-creation lock.** Two *different* strategies (new cart creation in
   parallel) can create two BMS carts; the last cookie wins. The consequence is cosmetic
   (a stray empty cart), never a duplicate order — orders are keyed by the specific cart id.
3. **Rate limiting is per-process.** With multiple replicas each process keeps its own
   counters. This is acceptable for abuse dampening; a shared limiter belongs at the edge.
4. **`/search` is dynamic and noindex.** Search results are personal and unbounded; they are
   not in the sitemap.
5. **Purchase analytics** are forwarded from the server only when BMS returns a
   `purchaseEventId` for the order; no client-side purchase event exists by design.


## 9. Runtime origin and rendering

The canonical origin is runtime configuration (`SITE_URL`, see `src/lib/site-url.ts`); nothing
is baked in at build time. Any page whose HTML embeds an absolute URL (home, catalogue, CMS
pages, `robots.txt`, `sitemap.xml`) is therefore rendered per request (`dynamic =
'force-dynamic'`), while the BMS reads behind it stay cached through the cache policy registry.
`src/instrumentation.ts` validates the origin once per process and logs the resolved value.

Same-origin checks derive the browser's origin from the proxy headers (`X-Forwarded-Host` /
`X-Forwarded-Proto`) and fall back to `Host`, because the standalone server builds `request.url`
from its bind address. The configured canonical origin is always accepted as well, so a
www/non-www alias configured in `SITE_URL` keeps working.
