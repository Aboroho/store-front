# Analytics and consent

## 1. Principles

1. **IDs come from BMS.** `GET /tracking/config` returns the Meta pixel, GA4 measurement and
   TikTok pixel ids. They are fetched server-side and passed to the client provider. The
   `NEXT_PUBLIC_GA_ID` / `NEXT_PUBLIC_META_PIXEL_ID` / `NEXT_PUBLIC_TIKTOK_PIXEL_ID` variables
   exist only as a documented fallback for environments where BMS has not configured pixels.
2. **Nothing loads before consent.** No vendor script is injected and no event is forwarded
   until the shopper chooses "Allow analytics".
3. **The private BMS key is never involved.** Browser events go to our own
   `/api/tracking/event`, which forwards a batch to BMS with the *publishable* tracking key.
4. **Purchase is server-side only.** It is not in the client allow-list.

## 2. Consent

- Cookie: `tasnim_consent = { analytics, marketing, decidedAt, version }`, 1 year, JS-readable.
- Read through `useSyncExternalStore` (`src/lib/analytics/client-consent.ts`) so there is no
  hydration mismatch and no cascading render.
- Banner: a small card above the mobile tab bar (bottom-right on desktop) with "Allow
  analytics" / "No thanks" and a link to the privacy policy. No dark patterns, no pre-ticked
  boxes, dismissible by choosing.
- The choice is POSTed to `/api/consent`, which seals the record server-side for the tracking
  route to gate on. The cookie alone is not trusted by the server.
- Denying consent leaves the store fully functional; only measurement is disabled.

## 3. Events

Client allow-list:

```
PageView, ViewContent, ViewCart, AddToCart, RemoveFromCart,
InitiateCheckout, AddShippingInfo, Search, Login,
CompleteRegistration, NewsletterSignup
```

Where they fire:

| Event | Trigger |
| --- | --- |
| `PageView` | route change (deduplicated per path) |
| `ViewContent` | PDP mount, with product stock item ids, name, `value` = price, currency BDT |
| `ViewCart` | cart page mount |
| `AddToCart` | successful add (price from BMS, never from the client cart meta) |
| `InitiateCheckout` | checkout page mount |
| `AddShippingInfo` | first successful quote with a district |
| `Search` | submitting the search dialog or form |
| `Login` / `CompleteRegistration` | successful auth actions |

Payloads carry commerce fields only: `content_ids`, `content_name`, `content_type`, `value`,
`currency`, `path`, `search_string`. No names, phone numbers, emails or addresses are sent to
any vendor or to BMS.

`AddPaymentInfo` and any purchase-like client event are deliberately not implemented: the only
payment is cash on delivery, so a browser-side "payment info" event would be a lie.

## 4. Server-side Purchase

After `POST /orders` succeeds:

1. The storefront already sent a stable `purchaseEventId` (derived from the idempotency key) in
   the order payload, so BMS can attribute the purchase exactly once even across retries.
2. `src/lib/analytics/server.ts` forwards a single batched event to BMS when the shopper has
   granted consent and a publishable key is configured.
3. Failures are logged as `TRACKING_FORWARD_FAILED` and never block the order.

## 5. Vendors

| Vendor | Loaded by | Notes |
| --- | --- | --- |
| GA4 | `gtag.js` injected at runtime after consent | `send_page_view: false`; we send `PageView` ourselves to avoid duplicates |
| Meta | `fbevents.js` after consent | `init` with the BMS-provided pixel id |
| TikTok | `ttq` script after consent | events forwarded if the SDK is present |

All scripts are loaded dynamically, allowed by the nonce + `strict-dynamic` CSP, and never block
rendering or first input.

## 6. Testing analytics

- Consent denial: no network requests to vendor domains, no `/api/tracking/event` calls.
- Consent grant: `/api/tracking/event` receives the batch; the mock records it
  (`GET /__mock/stats` → `trackingEvents`).
- `Purchase` never appears in a browser request; it appears only in the server log/forward path.
- Unit tests cover the server guard (drop without consent, drop disallowed names).
