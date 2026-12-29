# Tasnim storefront — documentation

A production storefront for **Tasnim** (women's shoes and bags, Bangladesh) built on the
Next.js App Router and integrated with the external **BMS Ecommerce API**.

The storefront owns no database. Every price, stock figure, delivery charge, coupon and
order record lives in BMS, and every BMS call is made from the server with a private API
key that never reaches a browser.

## Read in this order

| Doc | What it answers |
| --- | --- |
| [architecture.md](./architecture.md) | How the app is put together, request flows, boundaries, decisions and known gaps. |
| [design-system.md](./design-system.md) | Colour, type, spacing, components, states, motion, accessibility and editorial voice. |
| [api/bms-api-contract.md](./api/bms-api-contract.md) | The complete standalone contract this storefront implements against BMS. |
| [api/bms-integration.md](./api/bms-integration.md) | How the client, schemas, mappers and error handling consume that contract. |
| [api/bms-caching.md](./api/bms-caching.md) | The per-endpoint caching table and invalidation strategy. |
| [api/storefront-api.md](./api/storefront-api.md) | Our own route handlers: request/response shapes, CSRF, rate limits. |
| [features/catalogue.md](./features/catalogue.md) | Product list, filters, search, PDP, availability, prefetching. |
| [features/cart-and-checkout.md](./features/cart-and-checkout.md) | Cart capability, quote, COD order placement, idempotency. |
| [features/accounts.md](./features/accounts.md) | Registration, login, addresses, password reset, orders, wishlist. |
| [features/content-seo.md](./features/content-seo.md) | CMS pages, metadata, JSON-LD, sitemap, robots, OG images. |
| [features/analytics-consent.md](./features/analytics-consent.md) | GA4/Meta/TikTok wiring, consent gating, server-side Purchase. |
| [operations/environment.md](./operations/environment.md) | Every environment variable, what it does, and what happens if it is missing. |
| [operations/deployment.md](./operations/deployment.md) | Docker image, Dokploy deployment, health checks, rollback. |
| [operations/testing.md](./operations/testing.md) | Unit, API-integration and browser test suites, plus the BMS mock. |
| [operations/runbook.md](./operations/runbook.md) | Day-two operations: outages, failed orders, key rotation, incidents. |
| [reviews/ui-modernisation-2026-12.md](./reviews/ui-modernisation-2026-12.md) | What the December 2026 UI/audit pass changed, what was verified, and what is left. |

## The one-paragraph summary

Server Components render pages by calling a small set of typed functions in
`src/features/*/service.ts`. Those functions call `bmsRequest()` — the only HTTP client
allowed to talk to BMS — which validates the response with Zod and maps it into view
models. Browser mutations never touch BMS directly: they call our own route handlers, which
re-validate, attach the private key and capability tokens, and return a safe envelope.
Checkout is cash-on-delivery only, priced entirely by BMS, and protected against duplicate
orders by a deterministic idempotency key.

## Conventions used across these docs

- **Storefront** = this repository. **BMS** = the external Ecommerce API.
- Amounts are decimal strings (`"3200.00"`), never floats.
- `Idempotency-Key` refers to the BMS header on `POST /orders`.
- "Capability token" means a BMS-issued cart, customer or wishlist token held in a sealed,
  HttpOnly cookie.
- Anything marked **uncertain** in these docs is a place where the integration spec did not
  define behaviour and the storefront therefore degrades safely. Those are listed in
  [architecture.md § Known gaps](./architecture.md#known-gaps-and-assumptions).
