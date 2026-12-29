/**
 * Commercial messaging.
 *
 * These are *initial business assumptions* used only for non-binding guidance in the
 * interface. Delivery charges shown at checkout always come from BMS (`/cart/quote`,
 * `/shipping/quote`); nothing here is used in a calculation.
 */

export const DELIVERY_ESTIMATES = {
  insideDhaka: {
    charge: '৳80',
    timing: 'Usually delivered within 1 day',
    label: 'Inside Dhaka',
  },
  outsideDhaka: {
    charge: '৳150',
    timing: 'Usually delivered in 2–3 days',
    label: 'Outside Dhaka',
  },
  preorder: {
    timing: 'Preorder items usually arrive in 15–25 days',
    label: 'Preorder',
  },
  disclaimer:
    'Delivery charges are calculated by our store at checkout and confirmed on your order. Estimates are indicative.',
} as const;

export const POLICY_SUMMARY = {
  returns:
    'If something is not right, contact us and we will review a return under our returns policy.',
  exchange: 'Exchange requests are accepted within 7 days, subject to our exchange policy.',
  cod: 'Pay cash when your order is delivered.',
} as const;

export const TRUST_POINTS = [
  {
    title: 'Cash on delivery',
    description: 'Pay when your order reaches you — anywhere in Bangladesh.',
  },
  {
    title: 'Selected, not stocked randomly',
    description: "Every piece is chosen for Tasnim — refined shapes and materials that last.",
  },
  {
    title: 'Delivery across Bangladesh',
    description: 'Inside Dhaka in about a day, elsewhere in 2–3 days.',
  },
  {
    title: 'Real support',
    description: 'Questions about fit or an order? Talk to our team before and after delivery.',
  },
] as const;
