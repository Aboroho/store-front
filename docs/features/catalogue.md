# Catalogue: listing, filters, search and product pages

## 1. Routes

| Route | Rendering | Indexed |
| --- | --- | --- |
| `/products` | RSC, `revalidate` 60 for the unfiltered list, dynamic with filters | yes (canonical drops filters except `page`) |
| `/categories` | RSC, ISR | yes |
| `/categories/[slug]` | RSC, ISR per slug | yes |
| `/products/[slug]` | RSC, `revalidate` 120 | yes |
| `/search` | `force-dynamic` | no (`noindex`) |

## 2. Filters are URLs

Filtering never relies on JavaScript. `FilterPanel` renders links and a GET price form, built
by one function:

```ts
buildCatalogueHref(basePath, filters, overrides) // src/components/catalog/filter-panel.tsx
```

Supported parameters: `q`, `category`, `brand`, `inStock`, `minPrice`, `maxPrice`, `sort`,
`page`. `sort=featured` and `page=1` are omitted so URLs stay canonical. Changing any filter
resets to page 1. The same builder powers the sort select, the pagination links, the mobile
filter sheet and "clear all", so there is exactly one URL grammar.

Canonical rules:

- `/products` and `/categories/[slug]` are canonical without filters, except `?page=N`, which
  is kept so paginated pages declare themselves.
- Filtered and sorted permutations are crawlable but not canonical, so they cannot cannibalise
  the clean listing.

## 3. Product card

`ProductCard` shows a 3:4 image (fixed `sizes`, `loading="lazy"` except the first row), title,
price from BMS (`priceFrom`) and an optional struck-through compare-at price with a rounded
percentage badge. Stock is a badge, never a countdown or a fake scarcity bar.

Prefetch policy: `prefetch={false}` by default; `ProductGrid` sets `prefetchCount` (2–4) for
the cards that are likely above the fold.

## 4. Product detail page

Server-rendered sections, in order:

1. Breadcrumb (Home → Shop → Category → Product).
2. `ProductView` (client island): scroll-snap gallery on mobile with dots, thumbnail rail on
   `md`; sticky gallery on desktop. Selecting a variant switches the gallery image when BMS
   supplies a variant image.
3. `PurchasePanel` (client): variant selectors, live availability, quantity, add-to-bag, and a
   sticky mobile bar that appears when the main CTA scrolls away.
4. `ProductInfo` (server): sanitised description, specifications table, and an accordion for
   delivery, returns and payment copy.
5. `ReviewSection` (server + a small form): only approved reviews, a real rating breakdown,
   and a moderated submission form.
6. Related products.
7. JSON-LD (`Product`, `BreadcrumbList`) and a `ViewContent` analytics event.

### Variant selection

`src/features/catalog/variant-selection.ts` owns the logic (unit tested):

- `defaultSelection` prefers the first in-stock combination, then fills any declared attribute
  group that a variant does not carry, so a selector is never empty.
- `isValueAvailable` disables a value only when no in-stock variant carries it *given the other
  current selections*.
- `findVariant` matches the full selection; if no variant matches, the add-to-bag button is
  disabled and the panel explains why.

### Availability

Availability is fetched on demand from `POST /api/availability` when the page is older than
the ISR window, and re-fetched after a failed add-to-cart. It is never cached, because a stale
"in stock" produces a failed checkout later. The stock item id — never the product id — is
what the cart receives.

### Add to bag

`POST /api/cart/items` with `{ stockItemId, quantity, meta }`. The panel:

- blocks double submission while pending,
- maps `STOCK_UNAVAILABLE` to "Only N available" using the fresh availability,
- dispatches `tasnim:cart-updated` so the header badge and tab bar update together,
- fires `AddToCart` with `content_ids` = stock item ids, `value` = BMS price, `currency` BDT.

## 5. Search

Two surfaces:

- **Dialog** (header, `Cmd/Ctrl+K` or tap): debounced 220 ms queries to
  `/api/search/suggestions?q=`, arrow-key navigation, escape to close, and a "see all results"
  action. Requests are abortable; a stale response can never overwrite a newer one.
- **`/search?q=`**: full results page using the same catalogue query with `noindex`,
  `force-dynamic`, and a designed empty state that suggests categories.

## 6. Empty, loading and error states

- **No results:** explains the query may be too narrow, offers category links and a clear-all
  action.
- **Category with no products:** renders the category description plus "New pieces arrive
  weekly" and a link back to the full collection.
- **BMS unavailable:** the page renders cached data if present; otherwise a quiet message with
  a retry, never a raw error.
- **Loading:** `loading.tsx` skeletons mirror the grid (image block + two text lines) so the
  layout does not shift when data arrives.

## 7. SEO for catalogue pages

- Unique `<title>`/description per listing, canonical, OG/Twitter tags via `buildPageMetadata`.
- `CollectionPage` + `BreadcrumbList` JSON-LD on category pages.
- `Product` JSON-LD uses `AggregateOffer` only when variant prices genuinely differ, and
  `aggregateRating` only when BMS reports approved reviews.
- Images use descriptive alt text from BMS (`images[].alt`) or the product title.
- All product URLs appear in `sitemap.xml` (up to 2 000 products, paged 100 at a time).
