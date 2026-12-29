# Cart and checkout (cash on delivery)

## 1. Cart capability

The cart lives in BMS. The storefront holds only the capability:

```
cookie tasnim_cart = seal({ cartId, cartToken, expiresAt, itemCount })   // HttpOnly, 30d
```

- First mutation with no cookie → `POST /carts` → seal the new credentials.
- Every subsequent read/mutation sends `X-Ecommerce-Cart-Token` and replaces the items list wholesale (`PATCH /carts/{cartId}`).
- A BMS `401`/`404` on the cart means it expired: the cookie is discarded and the shopper is
  told to re-add their items (`CART_EXPIRED`).
- After a successful order the capability is consumed and the cookie is cleared.

### Cart page

Server-rendered (`/cart`) with a client island for mutations. It shows:

- line items with image, variant, unit price, quantity stepper and remove,
- a warning banner when any line has `sufficient: false` (with the available count),
- the coupon field (apply/remove against BMS),
- a summary with subtotal and discount from BMS and "Delivery calculated at checkout",
- a checkout CTA that is disabled while any line is unavailable.

Delivery is **not** estimated on the cart page. A number here would be a guess; the charge is
BMS's to decide and is shown at checkout once a district is chosen.

## 2. Checkout

`/checkout` is dynamic, noindex, and refuses to render the form when the cart is empty
(redirect to `/cart`). If BMS reports COD disabled, the page says so and offers contact
instead of a form. If the site requires an account, it offers sign-in/registration while
keeping the bag.

### Form

Three numbered sections, mobile-first: contact, delivery address, payment.

- `customerName`, `customerPhone` (Bangladeshi mobile, normalised from `+880`, `880`, `00880`
  and spacing/dashes), optional `customerAltPhone`.
- `deliveryAddress`, `deliveryDistrict` (from BMS locations), optional `deliveryUpazila`
  (fetched per district), optional `deliveryNote`.
- Payment: a single, explicit "Cash on delivery" panel stating that no online payment is taken.

Validation is shared: the same Zod schema (`features/checkout/schema.ts`) powers React Hook
Form in the browser and the route handler on the server. The server is the control.

### Live quote

Changing the district posts to `/api/checkout/quote` (debounced 250 ms, abortable). The
summary panel then shows subtotal, discount, delivery charge and the total **exactly as BMS
returned them**. Until a district is chosen it says "Select district" and quotes the indicative
copy from `src/config/commercial.ts`, clearly labelled as an estimate confirmed at checkout.

### Placing the order

```
POST /api/checkout/order
  guardMutation (origin, CSRF, 8/min/IP)
  ├ GET /site                → COD enabled, guest checkout allowed
  ├ normalise phone(s)
  ├ completed attempt with the same details hash? → return that order
  ├ cart snapshot (401/404 → CART_EXPIRED)
  ├ POST /carts/:id/validate → any insufficient line → STOCK_UNAVAILABLE
  ├ payload = items + delivery details + paymentMethod:'COD' (+ coupon)
  ├ Idempotency-Key
  ├ POST /orders
  ├ seal last order (30 min) + completed attempt (6 h)
  └ clear cart cookie
```

The client then navigates to `/checkout/success?code=ORD-…`, which renders the sealed order —
code, status label, lines, totals, delivery address, and "what happens next". That page never
re-queries BMS for a guest order and never shows an internal status.

## 3. Idempotency

**The rule:** a retry must never create a second order, and a retry must never be sent with a
new key.

**The mechanism:** the key is derived, not random.

```ts
bodyHash       = sha256(canonicalJson(payload))          // stable key order
idempotencyKey = 'ck_' + sha256(`${cartId}|${bodyHash}`) // 67 chars, [a-z0-9_]
```

Consequences:

| Scenario | Result |
| --- | --- |
| Double tap "Place order" | Both requests compute the same key; BMS replays one order |
| Timeout, shopper retries | Same cart, same details → same key → original order returned |
| Response lost, cart already consumed | Sealed completed attempt matches the details hash → original order returned from the cookie memo |
| Shopper edits address, then submits | Different details → different key → a genuinely new attempt |
| Different shopper / different cart | Different cart id → different key |

`externalOrderId` and `purchaseEventId` are derived from the same key, so they are equally
stable and cannot collide across unrelated orders.

Never done: regenerating the key on retry, trusting a client-supplied key, retrying with a
mutated payload under an old key.

## 4. What the storefront never sends or computes

- No `subtotal`, `discount`, `deliveryCharge`, `total` or `customerCollectable` in any request.
- No price is read from the cart line `meta`.
- No courier or shipping-method selection.
- No payment method other than `COD`; `bkash`/`sslcommerz` endpoints are never called and no
  provider UI exists.

## 5. Failure UX

| Situation | Message |
| --- | --- |
| Invalid phone | Field-level error: "Enter a valid Bangladeshi mobile number." |
| Stock changed | "Some items in your bag are no longer available… Review your bag" + link |
| Cart expired | "Your bag has expired… add your items again" + link |
| COD disabled | "Cash on delivery is temporarily unavailable… contact us" |
| BMS timeout | "Your order may already have been received. Press Place order again to safely retry, or check order tracking." |
| Rate limited | "Too many attempts. Please wait a moment and try again." |

## 6. Order tracking (guest and signed in)

- `/track-order` posts `{ code, phone }` to `/api/track-order` (POST so the phone stays out of
  URLs, logs and referrers). Wrong code and wrong phone produce the same response.
- `/account/orders` lists the signed-in customer's orders; `/account/orders/[id]` shows the
  full timeline.
- Cancellation is offered only before shipping and is executed by BMS; the storefront treats a
  BMS rejection as final.

## 7. Tests

- Unit: phone normalisation, form schema (including that a crafted payload cannot smuggle
  totals), money formatting.
- API integration (`tests/e2e/commerce.api.spec.ts`): add → quote → order → **identical retry
  returns the same order id** → cart consumed; invalid phone returns 422 with a field error;
  missing CSRF is rejected.
- Browser (`tests/e2e/storefront.ui.spec.ts`, Chromium): the full mobile journey from PDP to
  confirmation.
