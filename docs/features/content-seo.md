# Content, SEO and structured data

## 1. Content pages

BMS publishes pages (`GET /pages`, `GET /pages/{slug}`). The storefront gives the important
ones friendly URLs and renders everything else at `/pages/{slug}`.

| Friendly URL | BMS slug | Notes |
| --- | --- | --- |
| `/about` | `about-us` | brand story |
| `/contact` | `contact` | CMS copy plus live contact details from `/site` |
| `/shipping-policy` | `shipping-policy` | |
| `/return-and-exchange` | `return-and-exchange` | |
| `/privacy-policy` | `privacy-policy` | linked from the consent banner |
| `/terms-and-conditions` | `terms-and-conditions` | |
| `/pages/{slug}` | any other published slug | generic renderer |

There is exactly one canonical address per page: `next.config.ts` 308-redirects
`/pages/about-us` → `/about` (and the other mapped slugs), and the generic renderer performs
the same redirect as a second line of defence. The footer builds links through
`canonicalPathForSlug()` so it never generates a redirecting link.

`contentRouteMetadata()` and `CmsPage` share one implementation, so a page's title, canonical,
JSON-LD and visible heading can never disagree.

If BMS is unreachable, a content page still renders its heading and contact details plus
"This page is being updated" — it never shows a 500 to a crawler.

## 2. Metadata

Every page calls `buildPageMetadata()`:

```ts
buildPageMetadata({
  title, description, path,        // canonical path
  imageUrl, imageAlt,              // OG image
  type: 'website' | 'article',
  noindex,                         // robots
  siteName, keywords,
})
```

Behaviour worth knowing:

- `alternates.canonical` is absolute, built from `SITE_URL` (runtime).
- A title that already ends with the store name (`… · Tasnim`) is emitted as `{ absolute }`, so
  the layout's `%s · Tasnim` template cannot produce "Tasnim · Tasnim".
- `noindex` sets both the standard and Googlebot directives.
- OG and Twitter cards always carry a title, description and image (the generated brand card).

## 3. robots.txt and sitemap.xml

`robots.ts` allows everything except `/cart`, `/checkout`, `/account`, `/wishlist`, `/search`,
`/track-order` and `/api/`, and advertises the sitemap.

`sitemap.ts` includes:

- `/`, `/products`, `/categories`, `/track-order` (as a helpful public page),
- the six content routes,
- every category from BMS,
- every product slug (paged 100 at a time, capped at 2 000),
- any CMS page without a friendly route.

It never includes cart, checkout, account, wishlist, search or API URLs. It regenerates hourly.

## 4. Structured data

| Page | JSON-LD |
| --- | --- |
| Site-wide (layout) | `Organization`, `WebSite` + `SearchAction` |
| Product | `Product` with `Offer` or `AggregateOffer`, `Brand`, `AggregateRating` (only with real reviews) |
| Category | `CollectionPage` + `BreadcrumbList` |
| Content pages | `WebPage` + `BreadcrumbList` |
| Tracking | `WebPage` + `BreadcrumbList` |

Rules:

- `AggregateOffer` only when variant prices actually differ; otherwise a single `Offer`.
- `aggregateRating` only when `reviewCount > 0` and `averageRating` is present — never invented.
- Availability is `InStock`/`OutOfStock` from BMS variant data.
- JSON-LD is serialised with `<` escaped and injected via a script component; it needs no CSP
  nonce.
- No `Review` markup is emitted per review unless BMS returns individual approved reviews.

## 5. Open Graph image

`src/app/opengraph-image.tsx` renders a 1200×630 brand card with `next/og`: cream background,
burgundy rules, the tagline, "Women's shoes & bags · Dhaka, Bangladesh" and "Cash on delivery
nationwide". It is static, cached, and contains no product imagery or personal data.

## 6. Internal linking

- Breadcrumbs on PDP and content pages, matching the `BreadcrumbList` data.
- Footer: shop, help, about columns built from `FOOTER_NAV`, plus CMS policy links resolved to
  their canonical paths.
- Category navigation in the header (desktop) and drawer (mobile).
- Related products on the PDP (BMS-provided, four items).

## 7. Content workflow

1. Merchant edits and publishes the page in BMS.
2. Within `revalidate` (600 s for CMS pages) the storefront reflects it; on-demand tag
   invalidation is available to Server Actions if immediacy is ever required.
3. HTML is sanitised at render (`sanitizeRichHtml`): headings, paragraphs, lists, links,
   emphasis and tables survive; scripts, iframes, event handlers and `javascript:` URLs do not.
4. Storefront copy that is not CMS content — delivery estimates, exchange window, COD statement
   — lives in `src/config/commercial.ts` and is display-only, always paired with "confirmed at
   checkout" language.

## 8. Verifying SEO locally

```bash
curl -s localhost:3000/products/aria-pointed-heel | grep -o '<title>[^<]*</title>'
curl -s localhost:3000/products/aria-pointed-heel | grep -c 'application/ld+json'
curl -s localhost:3000/sitemap.xml | head -40
curl -s localhost:3000/robots.txt
```

The API integration suite asserts the sitemap excludes private paths, that private pages carry
`noindex`, and that the PDP emits `Product` JSON-LD.


## Sitemap and robots

- `/sitemap.xml` and `/robots.txt` are rendered **per request** (`dynamic = 'force-dynamic'`):
  every `<loc>` is absolute and built from the runtime `SITE_URL`, so a build made
  without the deployment's domain can never publish `http://localhost:3000` canonicals.
- Product coverage pages `GET /catalog/products` at `pageSize=100` (the BMS maximum)
  with bounded concurrency (3 pages at a time), de-duplicated slugs and a hard cap of
  5,000 product URLs. BMS exposes no product sitemap endpoint; the Meta CSV feed is not a
  sitemap and is not used.
- Nothing that robots.txt disallows appears in the sitemap: `/cart`, `/checkout`,
  `/account*`, `/wishlist`, `/search`, `/track-order`, `/api/*` are excluded from both.
- `/track-order` is `noindex, nofollow` (transactional form) and is therefore neither
  disallowed-but-listed nor listed-but-noindexed.
- Pages that embed absolute URLs (home, catalogue, CMS pages, sitemap, robots) render per
  request; their BMS reads stay cached through the cache policy registry, so the extra
  render cost is negligible.
