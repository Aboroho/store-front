/**
 * Non-binding commercial copy.
 *
 * Everything *measurable* comes from BMS:
 *  - delivery charges  → `GET /shipping/methods` (see features/commerce/delivery.ts)
 *  - cash on delivery  → `GET /site` (`codEnabled`)
 *  - exchange/returns  → the published policy pages
 *  - stock, prices, sale badges → the catalogue API
 *
 * What remains here is language that BMS has no setting for: indicative delivery
 * windows and the trust points shown on the homepage. These are the single place for
 * such wording; keep them short, honest and free of numbers that BMS also owns.
 */

export const DELIVERY_ESTIMATES = {
  /** Indicative dispatch/delivery language. No charges here: those come from BMS. */
  timing: 'Delivery times are confirmed when we call to confirm your order.',
  preorderTiming: 'Preorder pieces are sourced after ordering and take longer to arrive.',
} as const;

export const POLICY_SUMMARY = {
  cod: 'Pay cash when your order is delivered.',
  exchange: 'Exchange and return requests are handled under our published policy.',
  charges: 'Delivery charges are calculated by our store and confirmed on your order.',
} as const;

export const TRUST_POINTS = [
  {
    title: 'Cash on delivery',
    description: 'Pay when your order reaches you — anywhere in Bangladesh.',
    href: '/shipping-policy',
  },
  {
    title: 'Chosen, not stocked randomly',
    description: 'Every piece is picked for Tasnim — refined shapes and materials that last.',
    href: '/about',
  },
  {
    title: 'Delivery across Bangladesh',
    description: 'We deliver nationwide and confirm the details before dispatch.',
    href: '/shipping-policy',
  },
  {
    title: 'Real support',
    description: 'Questions about fit or an order? Talk to our team before and after delivery.',
    href: '/contact',
  },
] as const;
