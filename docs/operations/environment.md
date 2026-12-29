# Environment configuration

Configuration is supplied at runtime. The image contains no secrets and no `.env` file.

## 1. Required

| Variable | Example | What it does | If missing |
| --- | --- | --- | --- |
| `BMS_API_BASE_URL` | `https://bms.example.com/api/ecommerce/v1` | Base URL of the Ecommerce API, including the version segment | Startup validation fails; every page shows the designed error state and `/api/health` reports `misconfigured` (503) |
| `BMS_API_KEY` | `ec_live_…` | Site API credential (Bearer). **Server only.** | Same as above |
| `SESSION_SECRET` | 48 random bytes, base64 | AES-256-GCM key that seals cart/customer/wishlist/checkout cookies | Startup validation fails; no cookie can be sealed, so no session works |
| `SITE_URL` | `https://tasnim.example` | **Runtime** canonical origin: canonicals, OG URLs, JSON-LD, sitemap, origin checks, analytics `page_url`. Must be `https://` in production (loopback hosts allowed for local smoke tests) | The process logs a configuration error at startup and requests that need the origin fail fast. The image can be built without it — nothing is baked in at build time |

Validation lives in `src/lib/bms/env.ts` and runs on first use: the base URL must be absolute
http(s) and contain exactly one `/api/ecommerce/v1`, the key must match `^ec_(live|test)_`,
and the secret must be at least 32 characters. A violation throws
`BmsConfigurationError`, which surfaces as HTTP 503, not a 500 with a stack trace.
`SITE_URL` is validated separately in `src/lib/site-url.ts` (absolute, origin only,
`https` required in production) and checked once at server start by
`src/instrumentation.ts`. `NEXT_PUBLIC_SITE_URL` is still read as a deprecated fallback.

## 2. Optional

| Variable | Default | Notes |
| --- | --- | --- |
| `BMS_TIMEOUT_MS` | `12000` | Per-request timeout. Values below 2 000 are clamped up |
| `BMS_TRACKING_PUBLIC_KEY` | unset | Publishable `ec_track_…` key for forwarding browser analytics. Without it, events are still accepted and validated, then dropped silently |
| `NEXT_PUBLIC_GA_ID` | unset | GA4 measurement id — fallback only; BMS `/tracking/config` wins |
| `NEXT_PUBLIC_META_PIXEL_ID` | unset | Meta pixel id — fallback only |
| `NEXT_PUBLIC_TIKTOK_PIXEL_ID` | unset | TikTok pixel id — fallback only |
| `TRUSTED_PROXY_HOPS` | `1` | How many reverse proxies sit in front of the app. The client address for rate limiting is taken that many entries from the **right** of `X-Forwarded-For`, so a spoofed left-hand entry cannot mint a fresh identity. `0` ignores forwarding headers entirely (one shared bucket) — do that only if the app is exposed directly |
| `BMS_MEDIA_HOSTS` | unset | **Build-time** comma-separated allowlist of image CDN hosts for `next/image` (e.g. `cdn.tasnim.example,*.amazonaws.com`). The BMS API host is added automatically. A `**` wildcard is rejected by design |
| `PORT` | `3000` | Runtime port (the container sets it) |
| `HOSTNAME` | `0.0.0.0` | Bind address for the standalone server |
| `NODE_ENV` | `production` in the image | — |

## 3. Exactly what must never exist

- `NEXT_PUBLIC_BMS_API_KEY`, `NEXT_PUBLIC_BMS_API_BASE_URL`, or any other `NEXT_PUBLIC_*` that
  carries a secret. `src/lib/bms/env.ts` is the only reader of the BMS key, and it is
  `server-only`.
- A `.env` file inside the image. `.dockerignore` excludes `.env*`.
- API keys in client bundles, HTML, error messages or logs. The BMS client logs operation,
  route, status and duration only.

## 4. Local development

`.env.local` (git-ignored) with the mock:

```ini
BMS_API_BASE_URL=http://localhost:4000/api/ecommerce/v1
BMS_API_KEY=ec_test_mock_key_1234
BMS_TRACKING_PUBLIC_KEY=ec_track_mock_key_5678
SESSION_SECRET=dev-only-secret-at-least-32-characters-long
SITE_URL=http://localhost:3000
```

Start both processes:

```bash
npm run mock     # BMS mock on :4000
npm run dev      # storefront on :3000
```

## 5. Rotation

| Secret | Procedure | Effect |
| --- | --- | --- |
| `BMS_API_KEY` | Issue a new key in BMS, deploy it, revoke the old one after the rollout | None for shoppers; in-flight requests fail once |
| `SESSION_SECRET` | Deploy the new value | Every sealed cookie becomes invalid: carts, sessions and wishlists reset. Do this during low traffic and expect sign-outs |
| `BMS_TRACKING_PUBLIC_KEY` | Rotate in BMS, update, redeploy | Analytics forwarding pauses between the two events |

For a zero-downtime `SESSION_SECRET` rotation, run two deployments in parallel with the old
and new value (the `unseal` path returns `null` for the old value, which degrades to signed
out), then remove the old instance.

## 6. Verifying configuration

```bash
curl -s https://store.example/api/health | jq
# { "status": "ok", "checks": { "environment": "ok" } }

curl -s "https://store.example/api/health?deep=1" | jq
# adds checks.bms — 503 "degraded" if BMS is unreachable
```

Anything other than `status: "ok"` on the plain form means the container is misconfigured, not
that BMS is down.
