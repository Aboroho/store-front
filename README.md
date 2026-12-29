# Tasnim — storefront

A mobile-first, production storefront for **Tasnim**, a women's shoes and bags label in
Bangladesh. Built with the Next.js App Router and integrated with the external **BMS
Ecommerce API**, which owns the catalogue, stock, cart, pricing and orders.

> **The art of elegance.** Cash on delivery across Bangladesh. No online payment, no database
> of our own — BMS is the single source of truth.

## What this repository contains

- A complete shopping journey: browse → filter → search → product → bag → COD checkout →
  confirmation → tracking.
- Guest-first checkout with an optional account (orders, addresses, password reset, wishlist).
- Server-only BMS integration: typed endpoint registry, Zod validation of every response,
  timeouts, ETag support, capability tokens in sealed cookies, and a deterministic
  `Idempotency-Key` so a retry can never duplicate an order.
- SEO built in: per-page metadata and canonicals, Product/Offer/Breadcrumb JSON-LD (ratings
  only when real), sitemap, robots, OG image, and `noindex` on every private page.
- Consent-gated analytics wired from BMS (`/tracking/config`), server-proxied events, and
  purchase tracking only on the server.
- Documentation: architecture, design system, the full BMS contract, feature notes and
  operations runbooks — see [`docs/`](./docs/README.md).
- A complete BMS mock so the whole flow runs locally and in CI without the real backend.

## Stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, RSC, Turbopack), React 19, TypeScript strict |
| Styling | Tailwind CSS v4 with design tokens, shadcn-style primitives on Radix |
| Validation | Zod (shared schemas for browser and server) |
| Forms | React Hook Form + `@hookform/resolvers` |
| State | Server state from BMS; zustand only for the cart badge |
| Analytics | GA4 / Meta / TikTok, consent-gated, IDs from BMS |
| Tests | Vitest (unit), Playwright (API integration + browser journeys) |
| Delivery | Multi-stage Dockerfile, Next standalone output, non-root, health endpoint |

TanStack Query is deliberately absent: the only frequently refetched data are search
suggestions and availability, which are simpler as abortable fetches.

## Quick start

```bash
npm install

# Terminal 1 — the BMS mock (implements the contract, decrements stock, replays orders)
npm run mock

# Terminal 2 — the storefront
cp .env.example .env.local   # then adjust if needed; the defaults below already work
npm run dev                  # http://localhost:3000
```

Minimum `.env.local` for the mock:

```ini
BMS_API_BASE_URL=http://localhost:4000/api/ecommerce/v1
BMS_API_KEY=ec_test_mock_key_1234
BMS_TRACKING_PUBLIC_KEY=ec_track_mock_key_5678
SESSION_SECRET=dev-only-secret-at-least-32-characters-long
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Try it: `/` → `/products` → a product → pick a size → **Add to bag** → `/cart` →
**Checkout** → `01712345678` → place the order → confirmation. Then `/track-order` with the
code from the page.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Next dev server |
| `npm run build` | Production build (standalone output) |
| `npm run start` | Serve the production build (`PORT`, default 3000) |
| `npm run lint` | ESLint (flat config, Next core-web-vitals + TS) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest unit suite |
| `npm run e2e:api` | Playwright request-level integration suite (no browser needed) |
| `npm run e2e` | Playwright browser journeys (needs `npx playwright install chromium`) |
| `npm run mock` | BMS mock on port 4000 |
| `npm run verify` | typecheck → lint → unit tests → production build |
| `npm run format` | Prettier (with the Tailwind plugin) |

## Verified in this workspace

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `npx eslint .` | clean |
| `npx vitest run` | 59 tests passing (7 files) |
| `npx next build` | succeeds — pages, 24 route handlers, proxy |
| `npx playwright test --project=api` | 8 passing against the BMS mock |
| Standalone `node server.js` smoke | `/api/health`, `/`, product page, sitemap all 200 |

Browser journeys (`npx playwright test`) are committed but were **not executed** here: this
sandbox could not download Chromium. Lighthouse was likewise not run; the performance targets
in the architecture doc are targets, not measurements.

## Structure

```
src/app/          routes: pages, route handlers, sitemap, robots, opengraph-image
src/components/   ui primitives, layout shell, catalog/cart/checkout/account/orders pieces
src/features/     domain services (catalog, cart, checkout, customer, orders, wishlist, …)
src/lib/bms/      the only BMS client: endpoints, schemas, mappers, cache policies, env
src/lib/session/  sealed cookies for cart, customer, wishlist, checkout, consent
src/lib/seo/      metadata builder, JSON-LD, HTML sanitiser
src/proxy.ts      per-request CSP nonce and CSRF cookie seeding
mocks/bms/        a full BMS mock for local development and tests
tests/            unit (vitest) and e2e (playwright)
docs/             architecture, design system, API contract, features, operations
```

## Key guarantees

1. **The BMS API key never reaches the browser.** No `NEXT_PUBLIC_BMS_*` variable exists;
   `src/lib/bms/*` is `server-only`.
2. **The storefront never computes a payable amount.** Totals come from BMS quotes and orders.
3. **A retry cannot duplicate an order.** The idempotency key is derived from the cart and the
   canonical payload, so identical attempts reuse it and BMS replays the original order.
4. **Cash on delivery only.** No bKash/SSLCommerz endpoints, no payment provider UI, no courier
   picker.
5. **Internal BMS concepts stay internal.** `PRE_ORDER` renders as "Processing"; store names,
   warehouses, stock cost and suppliers never appear in the UI.
6. **Every private page is `noindex` and uncached**; catalogue and content pages are ISR.

## Documentation

Start at [`docs/README.md`](./docs/README.md). The two documents most worth reading first:

- [`docs/architecture.md`](./docs/architecture.md) — boundaries, flows and trade-offs.
- [`docs/api/bms-api-contract.md`](./docs/api/bms-api-contract.md) — the complete contract this
  storefront implements, written so BMS can be built from it.

## Deployment

`Dockerfile` builds a non-root standalone image; `docker build -t tasnim-storefront .`.
Dokploy instructions, environment reference and the post-deploy checklist live in
[`docs/operations/deployment.md`](./docs/operations/deployment.md) and
[`docs/operations/environment.md`](./docs/operations/environment.md).

## Licence

Proprietary — © Tasnim. All rights reserved.
