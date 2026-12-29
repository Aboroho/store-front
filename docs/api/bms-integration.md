# BMS integration

How the storefront consumes the contract in [bms-api-contract.md](./bms-api-contract.md).

## 1. The single client

`src/lib/bms/client.ts` is the only module allowed to perform BMS HTTP. It imports
`server-only`, so importing it from a client component is a build error rather than a leaked
key.

```ts
const { data, status, etag, notModified } = await bmsRequest({
  operation: 'catalog.products.get',  // stable label for logs and errors
  method: 'GET',
  path: `/catalog/products/${encodeURIComponent(slug)}`,
  schema: productResponseSchema,       // Zod, validated before anything is used
  cache: CACHE_POLICIES.productDetail(slug),
  tokens: { cartToken },               // only when the operation needs it
  idempotencyKey,                      // only for POST /orders
  ifNoneMatch: previousEtag,
});
```

What it guarantees:

| Guarantee | Implementation |
| --- | --- |
| Private key never leaves the server | `BMS_API_KEY` is read in `lib/bms/env.ts` and used only in the `Authorization` header here |
| No unvalidated data reaches the UI | Every response body is parsed by a Zod schema; a shape mismatch becomes `BmsError` (`SCHEMA`) not a runtime crash |
| Bounded latency | `AbortSignal.timeout(BMS_TIMEOUT_MS ?? 12_000)`; timeouts become `BmsError` with `timedOut: true` |
| Safe retries only | GET retried once on network error/5xx; POST/PATCH/DELETE never auto-retried |
| No secret or PII logging | Log line: `requestId, operation, method, route, status, durationMs, code` — never query strings, bodies, tokens or customer data |
| Oversized responses rejected | 2 MB cap before parsing |
| Config errors are loud | A path containing the version segment twice, or a malformed base URL, throws `BmsConfigurationError` at startup rather than 404ing in production |

## 2. Endpoint registry

`src/lib/bms/endpoints.ts` names every operation and owns its schema. Services call named
functions (`getProductBySlug`, `createOrder`, `applyCoupon`, …) rather than building URLs, so
the set of reachable BMS routes is reviewable in one file.

Each entry declares its cache policy explicitly. `bmsRequest` requires a `cache` field, which
means a new read cannot compile until someone decides how it should be cached.

## 3. Schemas and tolerance

Schemas live in `src/lib/bms/schemas/` (`common`, `site`, `catalog`, `commerce`, `requests`)
and are re-exported from `src/lib/bms/schemas.ts`.

Principles:

- **Required only what we truly need.** `id`, `title`, `slug`, prices for products; `id`,
  `code`, totals for orders. Everything else is optional and defaulted in the mapper.
- **Loose objects where BMS may add fields.** Envelopes and BMS error bodies accept unknown
  keys; the storefront never breaks because BMS shipped an extra property.
- **Strict where the browser is the source.** Our own request bodies use `.strict()`, so a
  crafted payload cannot smuggle `total` or `paymentMethod` into an order.
- **Numbers as strings for money.** `Decimal = z.string().regex(/^\d+(\.\d{1,2})?$/)`.
  There is no `z.coerce.number()` on money anywhere.

## 4. Mappers

`src/lib/bms/mappers.ts` converts raw shapes into view models (`ProductCardView`,
`CartView`, `OrderTrackView`, `CustomerView`, …). Rules:

- Never derive a price BMS did not send. `priceFrom` = minimum variant `price`;
  `compareAtPrice` = maximum `sellingPrice`/`listPrice`. Sums never happen here.
- Never surface internal identifiers: `customerStatusLabel('PRE_ORDER') === 'Processing'`, the
  payment method always reads "Cash on Delivery", `paymentStatusLabel('UNPAID')` reads "Cash
  due on delivery".
- Presentation metadata (title, variant, image) is used for display only — pricing and stock
  always come from the quote/validation payloads.
- Missing optional data renders nothing; it never renders a placeholder price or a fake
  rating.

## 5. Capability tokens in cookies

| Cookie | Contents | Lifetime | Flags |
| --- | --- | --- | --- |
| `tasnim_cart` | `{ cartId, cartToken, expiresAt, itemCount }` sealed (`cartId` is BMS's `id` from `POST /carts`) | 30 days | HttpOnly, SameSite=Lax, Secure in production |
| `tasnim_customer` | `{ customerId, customerToken }` sealed | 30 days | HttpOnly |
| `tasnim_wishlist` | BMS `guestToken` sealed as `{ wishlistToken }` | 30 days | HttpOnly |
| `tasnim_checkout` | completed-attempt memo `{ key, bodyHash, detailsHash, orderCode }` sealed | 6 hours | HttpOnly |
| `tasnim_last_order` | the confirmed order (for the confirmation page) sealed | 30 minutes | HttpOnly |
| `tasnim_cart_count` | badge number only | 30 days | readable by JS (non-sensitive) |
| `tasnim_csrf` | random token, seeded by `proxy.ts` | session | readable by JS (double-submit) |
| `tasnim_consent` | `{ analytics, marketing, decidedAt, version }` | 1 year | readable by JS |

Sealing is AES-256-GCM with `SESSION_SECRET`; `unseal` returns `null` for a tampered value, so
a forged cookie degrades to "signed out" rather than a crash.

## 6. Error mapping into the storefront

```
BmsError (status, code, message, fieldErrors, timedOut)
   │
   ├─ 401 on a customer call   → SESSION_EXPIRED (clear customer cookie, prompt sign-in)
   ├─ 401/404 on a cart call   → CART_EXPIRED   (clear cart cookie, ask to re-add)
   ├─ 404                      → NOT_FOUND      (page 404 or empty list)
   ├─ 409 / 422                → VALIDATION or CONFLICT with fieldErrors preserved
   ├─ 429                      → RATE_LIMITED   (+ Retry-After)
   └─ 5xx / network / timeout  → UNAVAILABLE    (retryable)
```

`apiError()` in `src/lib/api/responses.ts` performs the mapping and strips upstream detail.
The browser sees codes, human messages and field errors — never BMS payloads, stack traces or
the API key.

## 7. Analytics forwarding

`src/lib/analytics/server.ts` accepts browser events through `POST /api/tracking/event`,
drops anything not on the allow-list, requires `analytics === 'granted'` from the sealed
consent cookie, and forwards a single batch to BMS with the publishable tracking key when
one is configured. `Purchase` is not on the client allow-list at all: it is only produced by
the order service after a successful `POST /orders`, using the `purchaseEventId` the
storefront supplied.

## 8. Local development against the mock

`mocks/bms/` implements this contract, including envelope, error codes, capability headers,
ETag handling, idempotency replay and stock decrement.

```bash
npm run mock      # http://0.0.0.0:4000/api/ecommerce/v1, key ec_test_mock_key_1234
npm run dev       # storefront on :3000
```

Mock controls:

| Env var | Effect |
| --- | --- |
| `MOCK_BMS_PORT` | Listen port (default 4000) |
| `BMS_LATENCY_MS` | Artificial latency, useful for loading-state work |
| `BMS_FAIL_MODE=all-500` | Every endpoint fails with 500 |
| `BMS_FAIL_MODE=orders-500` | Only order creation fails |
| `MOCK_BMS_API_KEY` | Override the API key |
| `MOCK_BMS_TRACKING_KEY` | Override the publishable tracking key |

`POST /api/ecommerce/v1/__mock/reset` (Bearer key required) restores stock and clears carts,
orders, customers and tracking events so test runs are repeatable.
`GET /__mock/stats` and `GET /__mock/orders` expose state for assertions.

## 9. Adding an endpoint

1. Add the schema to `src/lib/bms/schemas/…`.
2. Add a named operation in `src/lib/bms/endpoints.ts` with a cache policy.
3. Add a mapper in `mappers.ts` if the shape is new.
4. Consume it from `src/features/*/service.ts` (never from a component, never from a route
   handler directly).
5. Extend the mock in `mocks/bms/server.mjs`.
6. Document it in [bms-api-contract.md](./bms-api-contract.md) and the cache table.
