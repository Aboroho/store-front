# Caching policy

Caching is a decision per endpoint, declared in `src/lib/bms/cache.ts` and enforced by the
type system: `bmsRequest` requires a `cache` setting, so a new read cannot ship without an
explicit choice.

Two layers are involved:

1. **Next.js data cache** — keyed by the BMS URL plus the sealed cookie state that affects it.
2. **HTTP cache headers** — what our own pages tell browsers and CDNs.

## 1. BMS reads

| Operation | Revalidate | Tags | Why |
| --- | --- | --- | --- |
| `site.get` | 300 s | `bms:site` | Branding and COD switches change rarely; 5 min keeps a switch responsive |
| `locations.index` / `locations.district` | 24 h | `bms:locations` | Districts and upazilas are effectively static |
| `catalog.categories.list` | 600 s | `bms:categories` | Navigation; slow-changing |
| `catalog.brands.list` | 600 s | `bms:brands` | As above |
| `catalog.products.list` | 60 s | `bms:products` | Stock and price visibility; short window keeps listings honest |
| `catalog.products.get` | 120 s | `bms:product:<slug>`, `bms:products` | PDP is the main SEO surface; price/stock re-read on every add-to-cart anyway |
| `catalog.products.related` | 120 s | `bms:products` | Cosmetic; shares the products tag |
| `catalog.reviews.list` | 60 s | `bms:reviews:<productId>` | Moderation changes should appear quickly |
| `banners.list` | 120 s | `bms:banners` | Campaign changes |
| `pages.list` / `pages.get` | 600 s | `bms:pages` / `bms:page:<slug>` | Policy and brand copy |
| `shipping.methods` | 600 s | `bms:shipping` | Informational only; not used for pricing |
| `coupons.list` | 300 s | `bms:coupons` | Optional discovery |
| `payments.methods` | 300 s | `bms:site` | Used only to confirm COD |
| `tracking.config` | 900 s | `bms:site` | Publishable pixel IDs |

### Never cached (`NO_STORE`)

| Operation | Why |
| --- | --- |
| `carts.*` (get/create/update/validate/coupon/merge) | Personal, price-bearing, changes on every mutation |
| `checkout.quote` | Must reflect current stock, coupons and district |
| `orders.*` (create/list/get/tracking/cancel/guest track) | Personal and time-sensitive |
| `customers.*` | Personal |
| `wishlist.*` | Personal |
| `inventory.availability*` | A purchase control — a stale "in stock" causes failed checkouts |
| `catalog.search.suggestions` | Personal query terms, unbounded cardinality |
| `tracking.events*`, `tracking.heartbeat` | Writes |

## 2. Storefront page caching

| Route | Setting | Reason |
| --- | --- | --- |
| `/` | `revalidate` 300 (via banners/site policies) | Editorial homepage, refreshed with campaigns |
| `/products`, `/categories/[slug]` | `revalidate` 60 (list) with dynamic search params | Filtered URLs are dynamic; the unfiltered page is cheap to re-render |
| `/products/[slug]` | `revalidate` 120 | SEO surface; stock is re-checked at add-to-cart |
| `/categories` | 300 s | Index page |
| `/about`, `/contact`, policy pages, `/pages/[slug]` | `revalidate` 600 | CMS content |
| `/cart`, `/checkout`, `/checkout/success`, `/account/*`, `/wishlist`, `/track-order*` | `force-dynamic` + `noindex` | Personal, must never be cached |
| `/search` | `force-dynamic` + `noindex` | Personal query, unbounded URLs |
| `/api/*` | `no-store` headers + `X-Robots-Tag: noindex` | Machine endpoints |
| `/sitemap.xml` | `revalidate` 3600 | Regenerated hourly |
| `/robots.txt` | static | — |

## 3. Invalidation

- **Time-based** invalidation is the default and is why the windows above are short for
  anything a shopper can buy.
- **Tag-based** invalidation is wired for the cases where immediacy matters (`bms:product:*`,
  `bms:pages`, `bms:site`). Next 16 only permits `revalidateTag(tag, profile)` inside Server
  Actions, so no route handler calls it; freshness is instead guaranteed by the short windows
  plus the fact that cart and checkout always re-read BMS.
- **Nothing personal is ever tagged**, because tags are global (a customer-scoped cache key
  would be required, which is exactly what we avoid by not caching personal reads).

## 4. Prefetching

Deliberately narrow:

- `ProductCard` defaults to `prefetch={false}`. Only the first two to four above-the-fold
  cards pass `prefetch` explicitly (`prefetchCount` on `ProductGrid`).
- Navigation links in the header rely on Next's hover/tap defaults; there is no `prefetch` on
  the full catalogue or on filter links.
- No `<link rel="prefetch">` for cart, checkout or account: those are dynamic and personal.

Rationale: on a 4G phone, blanket prefetching competes with the hero image for bandwidth and
inflates INP when the network is slow.

## 5. Conditional requests

`bmsRequest` accepts `ifNoneMatch` and surfaces `notModified`. Services that hold a previous
ETag (per process) can skip re-mapping on `304`. This matters most for the catalogue list and
for `/site`, both of which are hit on nearly every request.
