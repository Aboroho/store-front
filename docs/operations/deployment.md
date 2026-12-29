# Deployment

The storefront ships as a single Next.js standalone container. It needs no database, no
background worker and no writable volume.

## 1. Image

`Dockerfile` is a three-stage build:

| Stage | Purpose |
| --- | --- |
| `deps` | `npm ci` against the committed lockfile |
| `builder` | `npm run build` (Next 16 standalone output, telemetry disabled) |
| `runner` | `node:22-alpine`, non-root user `nextjs` (uid 1001), only `public/`, `.next/standalone` and `.next/static`, `curl` for the health check |

Runtime properties:

- `USER nextjs` — the process cannot write outside `/app`.
- `output: 'standalone'` — `server.js` serves pages and route handlers; no `next start` needed.
- No application configuration is baked in. `SITE_URL`, the BMS credentials and
  `SESSION_SECRET` are read at runtime, so one image is promoted across environments.
  The only build-time input is the optional `BMS_MEDIA_HOSTS` image allowlist.
- `HEALTHCHECK` calls `/api/health` (liveness only, so a BMS blip cannot restart a healthy
  container).

Build and run locally:

```bash
# Build-time only: image CDN hosts (comma separated). Not a secret.
docker build --build-arg BMS_MEDIA_HOSTS=cdn.tasnim.example -t tasnim-storefront .
docker run --rm -p 3000:3000 \
  -e BMS_API_BASE_URL=https://bms.example.com/api/ecommerce/v1 \
  -e BMS_API_KEY=ec_live_xxx \
  -e SESSION_SECRET="$(openssl rand -base64 48)" \
  -e SITE_URL=https://tasnim.example \
  tasnim-storefront
```

## 2. Dokploy

1. **Create the application**
   - Project: `tasnim` → Application: `storefront`.
   - Source: this Git repository, branch `main`, build type **Dockerfile**.
   - Dockerfile path `Dockerfile`, build context `.`.

2. **Environment**
   - Set `BMS_API_BASE_URL`, `BMS_API_KEY`, `SESSION_SECRET`, `SITE_URL`.
   - Optionally `BMS_TIMEOUT_MS`, `BMS_TRACKING_PUBLIC_KEY`, pixel fallbacks.
   - Mark `BMS_API_KEY`, `SESSION_SECRET` and (if used) `BMS_TRACKING_PUBLIC_KEY` as secrets.

3. **Networking**
   - Container port **3000**.
   - Enable the HTTPS/Let's Encrypt domain, e.g. `tasnim.example`.
   - Health check path `/api/health`, expected 200.

4. **Resources**
   - 0.5 vCPU / 512 MB is sufficient; the app is I/O-bound on BMS calls.
   - No persistent volume. Uploads and media live in BMS.

5. **Deploy** and verify:

   ```bash
   curl -fsS https://tasnim.example/api/health
   curl -fsS https://tasnim.example/products | head -c 200
   curl -fsS https://tasnim.example/sitemap.xml | head -20
   ```

6. **Auto-deploy** — enable "deploy on push" for `main` (or trigger manually from the Dokploy
   UI to keep releases deliberate).

### Compose alternative

```yaml
services:
  storefront:
    build: .
    restart: unless-stopped
    ports:
      - '3000:3000'
    environment:
      BMS_API_BASE_URL: ${BMS_API_BASE_URL}
      BMS_API_KEY: ${BMS_API_KEY}
      SESSION_SECRET: ${SESSION_SECRET}
      SITE_URL: ${SITE_URL}
      TRUSTED_PROXY_HOPS: ${TRUSTED_PROXY_HOPS:-1}
      BMS_TRACKING_PUBLIC_KEY: ${BMS_TRACKING_PUBLIC_KEY:-}
    healthcheck:
      test: ['CMD', 'curl', '-fsS', 'http://127.0.0.1:3000/api/health']
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s
```

## 3. Reverse proxy notes

- Forward `X-Forwarded-For` and `X-Forwarded-Proto`. Rate-limit keys use the
  `TRUSTED_PROXY_HOPS`-th entry from the right of `X-Forwarded-For` (default 1, i.e. the
  address your edge observed), so client-supplied entries cannot bypass limits. Increase
  `TRUSTED_PROXY_HOPS` if you add another proxy in front; set `0` only when the app is
  directly exposed.
- Do not strip cookies: cart, customer, wishlist, checkout, CSRF and consent are all cookie
  based.
- Do not cache `/api/*`, `/cart`, `/checkout`, `/account*`, `/wishlist` or `/track-order` at the
  edge. The app already sends `no-store` and `noindex`; a proxy must respect them.
- Caching `/products`, `/categories/*` and content pages at the edge is safe and recommended;
  respect the `s-maxage`/`stale-while-revalidate` headers Next emits.

## 4. Scaling

The app is stateless apart from in-memory rate-limit counters and per-process ETag memory, so
horizontal scaling is safe:

- Sessions are sealed cookies, not server state.
- Rate limits are per instance; with N replicas the effective limit is N × the configured
  value. Move to an edge/shared limiter if that matters.
- No sticky sessions required.

## 5. Releases and rollback

1. Merge to `main` → build passes (`npm run verify`) → deploy.
2. Verify `/api/health` and a product page.
3. **Rollback** by redeploying the previous image tag in Dokploy. No data migration exists, so
   rollback is instantaneous.
4. Rotating `SESSION_SECRET` on rollback will sign shoppers out; keep the same value across a
   rollback unless you intend a reset.

## 6. Post-deploy checklist

- [ ] `/api/health` returns `{"status":"ok"}`
- [ ] `/api/health?deep=1` reaches BMS (`checks.bms` present)
- [ ] Homepage shows live BMS branding and products
- [ ] A test product page shows price, sizes and delivery copy
- [ ] Add to bag → cart → checkout quote returns a district-based delivery charge
- [ ] `robots.txt` and `sitemap.xml` are reachable and reference the production domain
- [ ] `SITE_URL` matches the public origin and is `https://` (canonicals are absolute)
- [ ] `curl -s $SITE_URL/sitemap.xml | head` lists the production domain
- [ ] Order confirmation email/receipt path works (BMS responsibility)
- [ ] No `NEXT_PUBLIC_BMS_*` variables exist in the environment
