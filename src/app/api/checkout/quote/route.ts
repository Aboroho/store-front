import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { checkoutQuoteRequestSchema } from '@/features/checkout/schema';
import { quoteCheckoutCart } from '@/features/checkout/service';

export const dynamic = 'force-dynamic';

/**
 * Delivery + totals quote for the current cart.
 *
 * The browser sends a district only. Line items, unit prices, discounts, delivery
 * charge and totals are resolved by BMS from the cart capability — never from the
 * client, and never calculated here.
 */
export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'checkout.quote', limit: 90 });
  if (guarded) return guarded;

  const parsed = await readJson(request, checkoutQuoteRequestSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const quote = await quoteCheckoutCart(parsed.data.district);
    if (!quote) {
      return apiOk({ quote: null });
    }
    return apiOk({
      quote: {
        currency: quote.currency ?? 'BDT',
        subtotal: quote.subtotal,
        discount: quote.discount ?? undefined,
        deliveryCharge: quote.deliveryCharge ?? undefined,
        total: quote.total ?? undefined,
        coupon: quote.coupon ?? undefined,
        items: quote.items ?? [],
      },
    });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
