# Accounts

Guest-first commerce with an optional account. A shopper can complete the entire purchase
journey without signing in; an account adds order history, saved addresses and a persisted
wishlist.

## 1. Routes

| Route | Guard | Notes |
| --- | --- | --- |
| `/account/login` | redirects to `/account` when already signed in | `?next=` supported, validated to be a local path |
| `/account/register` | same | password ≥ 10 characters |
| `/account/forgot-password` | public | always reports success |
| `/account/reset-password?token=` | public | token from the email |
| `/account` | `(protected)` layout | overview: recent orders, counters |
| `/account/orders` | protected | paginated list |
| `/account/orders/[id]` | protected | tracking detail + cancellation |
| `/account/addresses` | protected | add / edit / delete / default |
| `/account/profile` | protected | details + password change |
| `/wishlist` | public (guest token or customer) | merged on sign-in |

The protected group is a route group (`app/account/(protected)/layout.tsx`) so the layout can
redirect unauthenticated visitors while login/register/reset stay reachable at the same URL
prefix.

## 2. Session

```
POST /api/account/login  { login, password }
  └─ BMS POST /customers/login (email or phone)
       └─ seal { customerId, customerToken } into tasnim_customer (HttpOnly, 30 days)
```

- Reads use `GET /customers/me` with `X-Ecommerce-Customer-Token`.
- A `401` from BMS clears the cookie and, for pages, redirects to
  `/account/login?next=<current path>`; for route handlers it returns `SESSION_EXPIRED`.
- `POST /api/account/logout` calls BMS, clears the sealed cookie and the wishlist/cart merge
  state.
- Passwords never touch the storefront beyond the request body; they are not logged, cached or
  stored.

## 3. Registration

Fields: name, email, phone (Bangladeshi mobile, normalised), password (≥ 10), confirmation.
The client validates shape; the server re-validates and BMS is the authority on uniqueness.
BMS `VALIDATION` field errors are mapped back onto the form fields.

## 4. Addresses

Addresses are BMS records. The UI:

- lists them with a "Default" marker,
- adds/edits with district (BMS locations) and upazila (dependent on district),
- deletes with a confirmation toast,
- feeds checkout: the default address pre-fills name, phone, street, district and upazila.

`isDefault` is sent to BMS; the storefront does not maintain its own default flag.

## 5. Password reset and change

- **Reset request:** `POST /customers/password-reset/request { email }`. The storefront always
  renders "If that email is registered, a reset link has been sent" — no account enumeration.
- **Reset confirm:** `{ token, password }`; success sends the shopper to sign in.
- **Change (signed in):** `{ currentPassword, newPassword }`; BMS invalidates other sessions and
  the UI says so.

## 6. Wishlist

- Guests get a wishlist token on first save, sealed in `tasnim_wishlist`.
- `POST /api/wishlist { productId, action }` toggles a product; the heart button reflects state
  and the wishlist page removes items immediately.
- On sign-in the storefront calls BMS's wishlist merge when configured; if merging fails the
  guest list is kept and the shopper sees no error — the wishlist is not a purchase path.
- `/wishlist` is `noindex` and dynamic.

## 7. Orders inside the account

- List pages show code, customer-facing status label, item count, total and date.
- Detail pages render the same `TrackingDetails` component as guest tracking, plus a
  cancellation form (`OrderCancel`) that requires a reason of at least five characters.
- Cancellation is offered only while the customer-facing status is before shipping; the button
  disappears afterwards rather than failing on click.

## 8. Security notes

- Login and registration are rate limited (8/min and 5/10 min per IP respectively).
- The `next` parameter is accepted only when it starts with `/` and not `//`.
- All account pages are `noindex` and dynamic; none are cached.
- Customer tokens are sealed; a tampered cookie is treated as signed out.
- Only name, email, phone and address fields are echoed back to the browser — never BMS
  internal ids beyond the ones already public in BMS responses.

## 9. Testing

Unit coverage focuses on schema validation and session-adjacent helpers. The account flows are
covered by the browser suite (`storefront.ui.spec.ts`) where a real browser is available; the
API integration suite covers the CSRF/origin rules that protect every account mutation.
