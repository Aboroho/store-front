# UI modernisation + production-readiness review (December 2026)

Branch `arena/99392792-store-front`. Everything below was executed in this workspace;
anything that could not be executed is listed as such rather than assumed.

## 1. Visual summary

The storefront keeps the existing foundation (Next 16 App Router, BMS-only data, sealed
cookie sessions) and was re-cut around the phone, which carries ~95% of traffic.

- **Header** — three things only on mobile: wordmark, search, bag. The drawer is gone because
  the tab bar is the navigation. Desktop keeps the inline serif wordmark, a quiet uppercase
  nav (New in · Shoes · Bags · Shop all · Our story) and search/account/bag on the right.
- **Announcement strip** — renders only when the CMS publishes an `ANNOUNCEMENT` banner. The
  old hardcoded “Easy exchange within 7 days / cash on delivery” bar is gone: it promised terms
  the store may not offer.
- **Bottom tab bar** — exactly Home, Shop, Search, Bag, Account. The bag badge moved to Bag,
  the wishlist left the bar entirely (account + product cards), each tab is ≥44px, and
  `env(safe-area-inset-bottom)` is respected. The bar hides on checkout and auth screens.
- **Homepage** — full-bleed art-directed hero (`<picture>` picks the mobile or desktop crop
  before download, one LCP image), four image-led category tiles (shoes and bags first when
  they exist), New in, The edit, a CMS editorial block only when a `HOME_PROMO` banner exists,
  and one service strip (COD, delivery charges from BMS, returns link). No filler sections, no
  invented popularity, no duplicated “new in” grid.
- **Product page** — swipeable gallery whose dots are real controls and stay in sync with
  variant choices; big price, size chips with struck-through unavailable sizes and a spoken
  stock state; a sticky purchase bar that sits exactly one tab-bar height plus the safe area
  above the tab bar; a size guide rendered from the BMS chart when the catalogue publishes one.
- **Cart** — one subtotal only, a mobile checkout bar above the tab bar, 44px quantity steppers,
  delivery “added at checkout” instead of a made-up ৳80/৳150.
- **Details** — deep burgundy used only for primary actions, selected states, badges and the
  brand mark; ivory/cream surfaces; sharp 2–4px radii; no gradients outside a single hero
  scrim, no glassmorphism, no shadow stacks, no animation beyond a 300–900ms image scale.

## 2. Files changed

Runtime origin and security
`src/lib/site-url.ts` (new), `src/instrumentation.ts` (new), `src/lib/seo/metadata.ts`,
`src/lib/bms/env.ts`, `src/lib/api/guard.ts`, `src/app/layout.tsx`, `src/app/robots.ts`,
`src/app/sitemap.ts`, `src/lib/seo/catalogue-sitemap.ts` (new), `next.config.ts`, `Dockerfile`.

Catalogue and commerce
`src/features/commerce/delivery.ts` (new), `src/config/commercial.ts`, `src/config/brand.ts`,
`src/features/catalog/types.ts`, `src/lib/bms/schemas/catalog.ts`, `src/lib/bms/mappers.ts`,
`src/components/catalog/{product-gallery,product-view,product-info,purchase-panel,catalogue-section}.tsx`,
`src/app/products/page.tsx`, `src/app/products/[slug]/{page,loading}.tsx`,
`src/app/categories/[slug]/page.tsx`, `src/app/categories/page.tsx`, `src/app/search/page.tsx`,
`src/lib/seo/jsonld.ts`.

Chrome, home and cart
`src/components/layout/{site-header,mobile-tab-bar,site-footer}.tsx`,
`src/components/content/{hero,cms-page}.tsx`, `src/app/page.tsx`, `src/app/cart/page.tsx`,
`src/components/cart/cart-client.tsx`, `src/app/checkout/success/page.tsx`,
`src/components/checkout/checkout-form.tsx`, `src/app/loading.tsx`, `src/styles/globals.css`.

Content pages and their rendering mode
`src/app/{about,contact,privacy-policy,shipping-policy,return-and-exchange,terms-and-conditions}/page.tsx`,
`src/app/pages/[slug]/page.tsx`.

Tests, fixtures, docs
`tests/unit/site-url.test.ts` (new), `tests/unit/rate-limit-proxy.test.ts` (new),
`tests/unit/seo-jsonld.test.ts`, `tests/e2e/commerce.api.spec.ts`, `tests/e2e/storefront.ui.spec.ts`,
`mocks/bms/server.mjs`, `vitest.config.ts`, `.env.example`, `README.md`,
`docs/api/bms-api-contract.md` (rewritten), `docs/api/{bms-integration,storefront-api}.md`,
`docs/{architecture,design-system}.md`, `docs/features/{accounts,cart-and-checkout,content-seo}.md`,
`docs/operations/{environment,deployment,runbook,testing}.md`.

## 3. Audit items

| Item | Status | Evidence |
| --- | --- | --- |
| A · runtime `SITE_URL` | **Fixed** | New `src/lib/site-url.ts` reads `SITE_URL` at runtime (deprecated `NEXT_PUBLIC_SITE_URL` fallback), rejects non-HTTPS in production, rejects paths/queries, allows loopback for local smoke tests. The Dockerfile no longer bakes a domain. `src/instrumentation.ts` validates once per process. Pages whose HTML embeds absolute URLs render per request. Verified on a production build: built with no `SITE_URL`, started with `SITE_URL=https://shop.tasnim.test`, canonical/OG/JSON-LD/robots/sitemap all use it; starting without it logs the reason and `/api/health` returns 503 `misconfigured`. |
| B · BMS contract docs | **Fixed** | `docs/api/bms-api-contract.md` rewritten against `api-routes.ts`: `X-Ecommerce-*` headers, `POST /carts` returns `id`, `pageSize` (max 100), `PATCH /carts/{cartId}` replaces items, wishlist `{wishlist, guestToken}`, tracking `platform`/`event_name`/`event_id`, `resetPath`, guest tracking semantics, provider endpoints out of scope. Architecture, integration, feature and operations docs updated; no `X-Cart-Token`/`perPage` remains. |
| C · bottom nav Bag tab | **Fixed** | Five tabs, badge on Bag only, wishlist removed, 44px targets, safe-area padding, hidden on checkout/auth. Unit-testable markup (aria-label `Bag, N items`). |
| D · gallery state sync | **Fixed** | Single controlled index; mobile dots are buttons that move the carousel, scroll updates the index, desktop thumbnails share the same state, variant selection drives it. |
| E · sticky bar safe area | **Fixed** | `bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))]`, matching content padding, no overlap with the tab bar. Browser assertion committed. |
| F · hero priority / art direction | **Fixed** | `<picture>` with a desktop `<source>` and one `fetchPriority="high"` image: one download, correct crop, no double LCP. |
| G · sitemap efficiency | **Fixed** | `pageSize=100`, bounded concurrency (3), de-duplication, 5 000-URL cap, runtime origin, `/track-order` removed (it is `noindex` and disallowed), robots ↔ sitemap consistency test added. |
| H · trusted-proxy rate limiting | **Fixed** | `TRUSTED_PROXY_HOPS` (default 1) reads `X-Forwarded-For` from the right; invalid headers fall back to one shared bucket. Same-origin checks derive the origin from `X-Forwarded-Host`/`X-Forwarded-Proto`/`Host` instead of the bind address. Documented, unit-tested. |
| I · hardcoded commercial values | **Fixed** | Charges come from `GET /shipping/methods`; COD copy follows `codEnabled`; the “7-day exchange” claim is replaced by a link to the published policy; `config/commercial.ts` now holds only wording BMS has no setting for. |
| J · remote image allowlist | **Fixed** | `next.config.ts` builds `remotePatterns` from `BMS_MEDIA_HOSTS` plus the BMS API host; `**` and non-host values are rejected; SVG disabled; localhost only outside production. |
| K · SEO | **Fixed** | Collection pages emit a non-empty `ItemList` with real items and `numberOfItems` (omitted when empty), product metadata prefers BMS `seo`/`social`, COD phrase conditional, `/track-order` excluded from the sitemap, robots/sitemap on the runtime origin, image alts from BMS, `<html lang="en">` (BMS exposes no locale). |

## 4. Contract discrepancies found

The storefront's BMS layer was already closer to the real contract than the documentation, so
this pass corrected the docs and closed the remaining gaps:

1. Documentation used invented header names (`X-Cart-Token`, `X-Customer-Token`,
   `X-Wishlist-Token`); the API uses the `X-Ecommerce-*` family.
2. Documentation claimed `POST /carts` returns `cartId`; it returns `id`.
3. Documentation used `perPage`; every paginated endpoint uses `pageSize` (products max 100,
   reviews max 50).
4. Documentation implied per-item cart routes; cart mutations are a full-list
   `PATCH /carts/{cartId}`.
5. Wishlist merge takes `{ guestToken }`, not `{ wishlistToken }`; `GET /wishlist` returns
   `{ wishlist | null, guestToken | null }`.
6. Tracking events are `{ platform, event_name, event_id, … }` behind
   `X-Ecommerce-Public-Tracking-Key` (origin-checked, never Purchase for browser keys) — not a
   Bearer call.
7. There is **no** product sitemap or sitemap feed endpoint; `GET /feeds/meta` is a Meta CSV
   feed gated by `ec_feed_…`.
8. Review eligibility and `/catalog/ratings` no longer exist; review submit answers 201/`PENDING`.
9. `POST /inventory/availability/bulk` takes an object with exactly one of `stockItemIds` or
   `skus` (max 100), never a bare array.
10. Products carry `sizeGuide`, `productDimensions`, `countryOfOrigin`, `warranty`,
    `productAttributes`, `shortDescriptionHtml` and `social` — the PDP now uses the size guide
    and the social/SEO fields instead of guessing.

## 5. Tests actually run

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc --noEmit` | clean |
| Lint | `npx eslint .` | clean |
| Unit tests | `npx vitest run` | **82 passed / 82** (9 files) |
| Production build | `npx next build` | success (standalone, 24 API routes, proxy) |
| API integration | `E2E_BASE_URL=http://localhost:3204 npx playwright test --project=api` against a production standalone build + BMS mock | **9 passed / 9** (added robots↔sitemap runtime-origin test) |
| Runtime origin smoke | standalone `node server.js` with `SITE_URL=https://shop.tasnim.test`, built without it | canonical, OG, JSON-LD, robots, sitemap all on the runtime origin |
| Misconfiguration smoke | standalone without `SITE_URL`, `NODE_ENV=production` | startup log explains it; `/api/health` → 503 `misconfigured`; pages fail fast |
| Route sweep | curl against the production build | 16 public routes 200; `/pages/privacy-policy` → 308 friendly redirect |
| PDP feature check | curl | size guide renders for footwear, absent for bags; sticky bar present; ৳80/৳150 rendered from BMS |

**Not run:** the Chromium browser journeys (`tests/e2e/storefront.ui.spec.ts`) — this sandbox
cannot install browser binaries, so the new tab-bar, gallery, sticky-bar and cart tests are
committed but unexecuted. Lighthouse was not run for the same reason. `docker build` was not
run (no Docker daemon); the image contract was checked by running the standalone build directly.

## 6. Known limits

- Pages carrying absolute URLs are request-rendered; BMS reads stay cached, but a CDN cannot
  cache the HTML. That is the price of a runtime-only origin and is documented in
  `docs/architecture.md`.
- Rate limiting remains per process. Behind N replicas the effective limit is N × configured.
- `TRUSTED_PROXY_HOPS` must match the real topology; a mismatch either weakens limits (too low)
  or buckets everyone together (too high/zero).
- No locale in BMS ⇒ `<html lang="en">` is fixed.
- Sale badges exist only where `discountPrice`/`listPrice` differ; there is no “New” or
  “Bestseller” badge because the contract exposes no such flag (`featured` is used only to
  select the homepage row).
- The demo catalogue is the mock; sizes/prices shown in local screenshots are fixtures.

## 7. Environment and deployment changes

New/changed variables — details in `docs/operations/environment.md`:

| Variable | Timing | Notes |
| --- | --- | --- |
| `SITE_URL` | runtime, **required** in production | `https://` origin only; replaces `NEXT_PUBLIC_SITE_URL` |
| `NEXT_PUBLIC_SITE_URL` | runtime, deprecated | read only when `SITE_URL` is unset; remove it after the switch |
| `TRUSTED_PROXY_HOPS` | runtime, default `1` | reverse proxies in front of the container |
| `BMS_MEDIA_HOSTS` | **build time**, optional | comma-separated image CDN hosts for `next/image`; BMS API host added automatically |

Dokploy: set `SITE_URL=https://your-store-domain.com` in the application environment, keep the
proxy forwarding `X-Forwarded-For`/`X-Forwarded-Proto`, and rebuild once with
`BMS_MEDIA_HOSTS=<cdn host>` if product images come from a CDN. No other change is required; the
image itself carries no configuration.

## 8. Suggested next steps

1. Run the Chromium suite in CI (`npx playwright install --with-deps chromium`) and add visual
   regression snapshots at 360/375/390/430/768/1280 for home, PLP, PDP, cart, checkout.
2. Run Lighthouse mobile on the production build in CI; the biggest remaining lever is font
   subsetting (Cormorant + Noto Sans Bengali are the heaviest assets).
3. Publish an `ANNOUNCEMENT` banner and a `HOME_HERO` mobile crop in BMS so the strip and art
   direction are exercised with real content.
4. If catalogue size approaches the 5 000-URL sitemap cap, split with `generateSitemaps` and a
   sitemap index.
5. Consider a shared rate-limit store (Redis) if the deployment scales beyond one replica.
