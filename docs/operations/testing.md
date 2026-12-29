# Testing

Three suites, each with a clear job. What was actually executed in this workspace is stated at
the end — nothing here is claimed as passing unless it was run.

## 1. Static checks

```bash
npm run typecheck   # tsc --noEmit, strict
npm run lint        # eslint (flat config, next/core-web-vitals + typescript)
```

Both are part of `npm run verify`, which also runs the unit suite and a production build.

## 2. Unit tests (Vitest)

```bash
npm run test          # vitest run
npm run test:watch
```

Location `tests/unit/**`, environment `node` (a file can opt into jsdom with
`// @vitest-environment jsdom`). The suite targets logic where a bug would be expensive and
where the code is pure:

| File | Covers |
| --- | --- |
| `money.test.ts` | `formatMoney` (৳, grouping, no fake decimals in the wrong place), `discountPercent`, `compareMoney`, rejection of malformed values |
| `checkout-schema.test.ts` | Bangladeshi phone normalisation (`+880`, `880`, `00880`, spaces/dashes), required fields, and that unknown keys (e.g. `total`, `paymentMethod`) are stripped |
| `variant-selection.test.ts` | default selection prefers in-stock, availability respects other selections, group filling |
| `catalogue-href.test.ts` | the single URL builder: defaults omitted, filters serialised, overrides, encoding |
| `seo-jsonld.test.ts` | `AggregateOffer` only for differing prices, `aggregateRating` only with real reviews, out-of-stock availability, breadcrumb positions, title de-duplication |
| `mappers.test.ts` | `PRE_ORDER` → "Processing", COD wording, price selection from variants, money stays a string |
| `security.test.ts` | sealed-cookie round-trip and tamper rejection, `safeEqual`, rate-limit windows and bucket isolation, HTML sanitisation (scripts/handlers/`javascript:` removed) |

`server-only` is aliased to a stub in `vitest.config.ts` because these modules are imported
directly rather than inside an RSC bundle.

## 3. API integration tests (Playwright, no browser)

```bash
npm run mock                 # terminal 1
npm run dev                  # terminal 2
npm run e2e:api              # or: E2E_BASE_URL=… npx playwright test --project=api
```

`tests/e2e/commerce.api.spec.ts` drives the real route handlers against the BMS mock:

- add to bag → cart subtotal from BMS,
- checkout quote for `Dhaka` → delivery charge and total from BMS,
- `POST /api/checkout/order` → order code, `paymentMethod: COD`, collectable amount,
- **the identical retry returns the same order id and code** (idempotency),
- the cart capability is consumed afterwards,
- invalid phone → 422 with `fieldErrors.customerPhone`,
- missing CSRF token → 403 `CSRF_FAILED`,
- guest tracking with a wrong phone → `order: null`,
- catalogue and PDP render, PDP contains `Product` JSON-LD,
- `robots.txt` and `sitemap.xml` exclude private routes,
- private pages carry `noindex`,
- `/api/health` reports a status.

Each test uses a distinct `X-Forwarded-For` so rate-limit buckets are independent, and the
suite calls the mock's `POST /__mock/reset` before every test so stock is deterministic.

## 4. Browser journeys (Playwright, Chromium)

```bash
npx playwright install chromium   # needs network access to the browser CDN
npm run e2e
```

`tests/e2e/storefront.ui.spec.ts` covers:

- homepage hero, product link and search dialog suggestions,
- catalogue filter navigation without JavaScript-only behaviour,
- PDP with structured data,
- designed 404,
- **mobile purchase journey** (390×844): choose size → add to bag → cart → checkout → fill form
  → district quote → place order → confirmation with an `ORD-` code,
- mobile tab bar navigation,
- wishlist save and list,
- guest tracking with no match,
- content pages.

## 5. Manual smoke checks

```bash
curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/
curl -s localhost:3000/products/aria-pointed-heel | grep -o '<title>[^<]*</title>'
curl -s localhost:3000/robots.txt
curl -s localhost:3000/sitemap.xml | head -20
curl -s localhost:3000/api/health
```

## 6. What was executed for this delivery

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc --noEmit` | clean |
| Lint | `npx eslint .` | clean |
| Unit tests | `npx vitest run` | **59 passed / 59** (7 files) |
| Production build | `npx next build` | success — pages + 24 API routes + proxy |
| API integration | `npx playwright test --project=api` | **8 passed / 8** against the BMS mock |
| Production server smoke | standalone `node server.js` + curl | `/api/health` 200, `/`, `/products/[slug]`, `/sitemap.xml` 200 |
| Browser journeys | `npx playwright test` (chromium) | **not run** — the sandbox could not download Chromium (`npx playwright install chromium` failed). The specs are committed and ready for CI. |
| Docker image | `docker build` | **not run** — no Docker daemon in this environment. The build inputs (standalone output, `.dockerignore`, non-root stages) were verified by running `node server.js` from `.next/standalone` directly. |

Lighthouse scores are targets, not measurements: the environment used here has no browser, so
no Lighthouse run was performed on this build.

## 7. Adding tests

- Pure helper or schema → unit test.
- Anything that crosses the HTTP boundary → API integration test.
- Anything with layout, focus or a multi-step flow → browser test.
- Never assert on internal status identifiers; assert on the customer-facing label.
