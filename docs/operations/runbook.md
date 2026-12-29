# Runbook

Day-two operations. Each section: how to tell, what to do, what not to do.

## 1. BMS is down or slow

**Symptoms:** pages show the designed "we could not load" state; `/api/health?deep=1` returns
503 `degraded`; checkout returns 503 `UNAVAILABLE`; BMS log lines show `network-error` or
`timeout`.

**Do:**

- Confirm from outside the cluster: `curl -s -o /dev/null -w '%{http_code}' <BMS>/health`.
- Check whether cached pages still render (catalogue ISR keeps serving for 60–120 s).
- If BMS is down for long, keep the container running — restarting will not help and the
  liveness check deliberately does not depend on BMS.

**Do not:** restart the app expecting a fix, or disable the COD check to "keep orders flowing".
The COD check exists so an outage cannot silently accept orders that BMS cannot fulfil.

## 2. A shopper says their order did not go through

1. Ask for the order code and the phone number used.
2. `/track-order` (or `POST /api/track-order`) with those details.
3. If nothing is found, ask them to retry **the same submission**. The idempotency key is
   derived from the cart and details, so a retry cannot duplicate an order that did land.
4. If they changed their address between attempts, that is a different attempt and a second
   order may legitimately exist — check both codes and cancel the duplicate in BMS.
5. Never ask a shopper to "just place it again" after editing the bag unless you have first
   checked whether the earlier attempt produced an order.

## 3. Duplicate orders appear in BMS

Should not be possible through the storefront. Investigate before assuming a bug:

1. Compare `externalOrderId` values (`WEB-XXXXXXXXXXXX`). Identical values mean the same
   idempotency key reached BMS twice and BMS did not replay — that is a BMS idempotency bug;
   raise it with the platform team with both order codes.
2. Different `externalOrderId` values mean different cart ids or different payloads: the
   shopper made two genuinely distinct attempts (e.g. retried after changing something).
3. Cancel the duplicate in BMS and refund per policy.

## 4. Checkout returns `COD_DISABLED`

- `GET /site` on BMS: is `codEnabled` true?
- If it is false and the merchant did not intend that, it is a BMS configuration issue. The
  storefront is behaving correctly: it refuses to take an order it cannot fulfil.
- Do not patch the storefront to bypass the flag.

## 5. Stock failures (`STOCK_UNAVAILABLE`)

Expected when two shoppers race for the last unit. The bag shows "Only N available", and the
order endpoint re-validates before creating the order.

If it happens constantly for an item BMS says is in stock, compare
`GET /inventory/availability?stockItemId=…` with `POST /carts/:id/validate`. A disagreement is a
BMS data issue (e.g. reservations not released).

## 6. Rate limiting feels too aggressive

Limits (per IP, in memory):

| Scope | Limit |
| --- | --- |
| `checkout.order` | 8/min |
| `account.login` | 8/min |
| `account.register` | 5 / 10 min |
| `reviews.submit` | 6/min |
| `orders.track.guest` | 6/min |
| `cart.add` | 90/min |
| `cart.update` / `cart.remove` | 120/min |
| `search.suggestions` | 90/min |

A whole office or a carrier CGNAT can share an IP. If legitimate traffic is being blocked, the
correct fix is at the edge (per-IP policy, or a shared limiter) — not removing the limits.
Remember each replica keeps its own counters, so scaling multiplies effective capacity.

## 7. Cookies, sessions and the "everything logged out" event

- All sealed cookies depend on `SESSION_SECRET`. If it changed, every shopper is signed out and
  every cart and wishlist resets. Check the deployment history before debugging anything else.
- A single user losing their cart usually means the cart expired in BMS (30-day cookie TTL plus
  BMS's own expiry). They will need to re-add items.
- `CART_EXPIRED` on checkout with a full-looking bag means the BMS cart was released; the next
  add creates a fresh cart.

## 8. Analytics discrepancies

1. Did the shopper consent? Check for the `tasnim_consent` cookie and the sealed server record.
2. Is `BMS_TRACKING_PUBLIC_KEY` set? Without it, events are validated then dropped (by design).
3. Are pixel ids present in `GET /tracking/config`? Env fallbacks only apply when BMS is silent.
4. Purchases are counted server-side, exactly once per `purchaseEventId`. A retry reuses the
   same event id, so a duplicated order cannot double-count.
5. If counts differ from a vendor dashboard, first compare time zones and attribution windows —
   the storefront sends UTC ISO timestamps.

## 9. Search engine issues

- Canonicals are absolute and built from the runtime `SITE_URL`. If that value is wrong, every
  canonical is wrong: fix the env var and redeploy rather than editing metadata.
- Private pages must stay `noindex`; the integration suite asserts this. If a page has become
  indexable, check that its `generateMetadata` still sets `noindex: true`.
- The sitemap regenerates hourly and lists catalogue + content only. If a new product is
  missing, check that BMS returns it from `/catalog/products` (and that its slug is unique).

## 10. Rotating the BMS API key

1. Create the new key in BMS (`ec_live_…`), keeping the old one active.
2. Update `BMS_API_KEY` in Dokploy, deploy.
3. Verify `/api/health?deep=1` and one product page.
4. Revoke the old key.

If requests fail with 401 immediately after rotation, the deployment did not pick up the
variable — check the container environment, not the code.

## 11. Rolling back

Redeploy the previous image tag. There is no schema, no migration and no persistent state in
the app, so a rollback is safe at any time. Keep `SESSION_SECRET` stable across the rollback
unless you want to sign everyone out.

## 12. Where the evidence is

| Question | Where to look |
| --- | --- |
| Did the request reach BMS, and how long did it take? | One JSON line per BMS call: `scope: "bms"`, `operation`, `route`, `status`, `durationMs`, `requestId` |
| Why did an order fail? | Route handler logs plus the storefront's error code in the response; BMS holds the authoritative order state |
| What did the shopper see? | The error `code` in the API response maps 1:1 to a message in `src/lib/api/responses.ts` |
| Is the app healthy? | `/api/health` (liveness) and `/api/health?deep=1` (BMS reachability) |
