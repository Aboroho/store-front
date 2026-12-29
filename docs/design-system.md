# Design system

A quiet, editorial boutique: cream paper, deep burgundy, generous space, and type that does
the talking. Everything is designed mobile-first at 390 px and then allowed more room.

No emoji. No gradients. No rounded-pill cards. No popups that interrupt browsing. Every
button performs a real action or is not rendered.

## 1. Colour

Tokens live in `src/styles/globals.css` as Tailwind v4 `@theme` variables, so utilities and
arbitrary values share one source.

| Token | Value | Use |
| --- | --- | --- |
| `--color-primary` | `#641C32` | Brand marks, primary buttons, active nav, links |
| `--color-primary-hover` | `#812B46` | Hover/pressed state for primary surfaces |
| `--color-primary-soft` | `#F3E6E9` | Quiet brand wash behind chips and selected states |
| `--color-cream` | `#FAF8F5` | Page background |
| `--color-surface` | `#FFFFFF` | Cards, sheets, inputs |
| `--color-ink` | `#292326` | Primary text |
| `--color-ink-soft` | `#777078` | Secondary text, metadata |
| `--color-line` | `#EAE3E5` | Hairline borders, dividers |
| `--color-line-strong` | `#D9CFD3` | Input borders, dashed empty states |
| `--color-muted` | `#F5F0F1` | Skeletons, inert surfaces |
| `--color-success` / `--color-danger` | green / red family | Confirmation and destructive feedback only |

Brand colour precedence: values returned by BMS `GET /site` (logo, name, contact details)
override copy, but the palette itself is fixed in CSS. If BMS supplies a logo we render it;
otherwise the wordmark is set in the display face.

Contrast: `#292326` on `#FAF8F5` is 12.6:1; `#777078` on `#FAF8F5` is 4.6:1; white on
`#641C32` is 8.9:1. All body text meets WCAG AA, most meets AAA.

## 2. Typography

| Role | Family | Size (mobile → desktop) | Notes |
| --- | --- | --- | --- |
| Display / headings | Cormorant Garamond (serif) | 2 rem → 2.75 rem for H1; 1.25 rem for section titles | Tight leading (`leading-tight`), normal weight, never faux-bold |
| Body | Inter Variable | 0.9375 rem | `leading-relaxed`, max ~68 characters per line |
| Eyebrow / meta | Inter | 0.6875–0.75 rem | Uppercase, `tracking-[0.16em]`, `text-ink-soft` |
| Bengali | Noto Sans Bengali | inherits | Used automatically for Bengali characters |

Fonts are self-hosted via `@fontsource`, declared with `display: swap`, and preloaded for the
weights used above the fold. `next/font` fallback metrics keep CLS near zero.

Type rules:

- One H1 per page; section headings are H2s and never styled to look like the H1.
- Prices use `tabular-nums` so digits do not jitter when quantities change.
- Uppercase is reserved for eyebrows, nav and small labels — never for sentences.

## 3. Space, radius, elevation

- **Spacing scale:** 4 px base; page gutters 16 px mobile / 24 px tablet / 40 px desktop
  (`container-page`).
- **Vertical rhythm:** sections use 48–80 px separation; the homepage breathes rather than
  stacking banners.
- **Radius:** 2–4 px on images, inputs and panels. Nothing is a pill except status chips and
  the circular icon buttons (which are 32–40 px targets).
- **Elevation:** one shadow token (`--shadow-raised`) used only for floating UI — the search
  dialog, the mobile drawer and the consent card. Cards use borders, not shadows.

## 4. Components

### Buttons (`src/components/ui/button.tsx`)

| Variant | Appearance | Use |
| --- | --- | --- |
| `primary` | Burgundy fill, white text | The single most important action on a screen |
| `outline` | 1 px `line-strong`, ink text | Secondary action next to a primary |
| `ghost` | No border, hover wash | Tertiary and destructive-adjacent actions |
| `link` | Underlined text | Inline navigation inside copy |

Sizes: `sm` 36 px, `md` 40 px, `lg` 48 px. All are ≥ 44 px tall on touch via padding where
they are the primary target. Disabled state drops opacity and blocks pointer events; loading
state swaps the label for a spinner plus a present-participle ("Placing order…").

### Inputs

40 px tall, 1 px `line-strong` border, 3 px radius, ink text, `ink-soft` placeholder. Focus
ring is a 2 px primary ring offset by 2 px — visible on both cream and white. Errors set
`aria-invalid` and render a `FieldError` in `--color-danger` below the field, wired by
`aria-describedby`. Hints (`FieldHint`) are used for genuinely helpful text only ("We call to
confirm every order before dispatch"), never for restating the label.

### Product card

3:4 image, title, price, optional "was" price with a small percentage badge. Hover lifts the
image scale by 3% over 500 ms and shifts the title to primary. Sold-out pieces keep their
image and gain a small "Sold out" plate rather than disappearing.

### Price

`formatMoney` renders `৳3,200` (no trailing `.00`, thousands separated). A compare-at price
is shown struck through at `ink-soft`. The card never computes a discount amount, only a
rounded percentage derived from two BMS prices.

### Empty, loading and error states

Designed, not accidental:

- **Empty:** display-face headline, one sentence of guidance, one action.
- **Loading:** skeletons that mirror the final layout (image block, two text lines), no
  spinners on first paint. Spinners are reserved for in-place actions.
- **Error:** plain language, what happened, what to do next, and a way forward. Never a code
  or a stack trace.

## 5. Motion

- 150–200 ms for hover/focus colour changes; 500 ms for image scale.
- One entrance animation only: `animate-fade-up` on the consent card and dialogs.
- Everything respects `prefers-reduced-motion` — animations collapse to instant state
  changes.

## 6. Layout and navigation

- **Mobile header** is deliberately minimal: wordmark, search, bag. Nothing else competes for
  a 360px row, and a navigation drawer does not exist because the tab bar covers navigation.
- **Mobile tab bar** is fixed with exactly five destinations: Home, Shop, Search, Bag, Account.
  The bag badge belongs to the Bag tab only; the wishlist has no tab (it lives in the account
  area and on product cards). Every tab is at least 44px tall, and `--bottom-nav-height`
  plus `env(safe-area-inset-bottom)` is reserved on `<main>` so content never hides behind it.
- **Announcement strip** renders only when the CMS publishes an `ANNOUNCEMENT` banner — the
  storefront never invents a promotion, an offer or a shipping promise for that bar.
- **Desktop:** inline primary nav (New in, Shoes, Bags, Shop all, Our story), search, account and
  bag on the right. No "Sale" entry: BMS exposes no sale filter, and a sort order is not a sale.
- **PDP:** two columns from `md` with a sticky gallery. On mobile the sticky purchase bar sits
  exactly one tab-bar height above the tab bar (plus the safe-area inset), so both stay reachable
  and neither covers the other. Page content reserves that height.
- **Cart:** mobile checkout bar mirrors the PDP bar; the inline summary is desktop-only so the
  subtotal is never rendered twice.

## 7. Editorial voice

Warm, precise, unfussy. Short sentences. British spelling ("colour", "delivery"). Never
exclamation marks, never urgency theatre, never "Oops".

| Instead of | Write |
| --- | --- |
| "Oops! Something went wrong." | "We could not load this page. Try again, and if it keeps happening our team can help." |
| "Out of stock!" | "Sold out" (badge) / "This size is currently unavailable." |
| "Order placed successfully!!!" | "Your order is confirmed." |
| "Login failed" | "That email or password did not match. Please try again." |
| "Invalid phone" | "Enter a valid Bangladeshi mobile number, e.g. 01712345678." |

Commercial copy is split by ownership:

- **Charges** come only from BMS (`GET /shipping/methods` via `features/commerce/delivery.ts`).
  No fee is hardcoded anywhere; if BMS has no shipping configuration the charge line is omitted.
- **Cash on delivery** copy renders only when `GET /site` reports `codEnabled: true`.
- **Policies** (returns, exchange, shipping) are linked, never paraphrased into a promise.
- What remains in `src/config/commercial.ts` is the single place for language BMS has no setting
  for: indicative delivery wording and the four trust points.

## 8. Accessibility checklist

- Every interactive element is a real `<button>`, `<a>` or form control; the mobile drawer and
  dialogs use Radix primitives for focus trapping and escape handling.
- Icon-only controls carry `aria-label` (e.g. "Open menu", "Cart, 2 items").
- Live regions: cart quantity updates and the tracking result use `aria-live="polite"`.
- Form errors are announced through `aria-describedby`; required fields are marked in the
  label text, not by colour alone.
- Colour is never the only signal: availability uses text plus colour.
- Skip link to `#main` is the first focusable element.
- Focus is never trapped in the sticky add-to-bag bar; it is a sibling of the main CTA, not a
  duplicate of its accessible name.

## 9. Do not

- Add emoji to UI copy or metadata.
- Add a modal for newsletters, discounts or "spin to win".
- Use more than one primary button per view.
- Put prices inside images.
- Render CMS HTML without `sanitizeRichHtml`.
- Show a countdown, a stock bar or a fake review count.
