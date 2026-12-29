import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { placeOrderRequestSchema } from '@/features/checkout/schema';
import { placeOrder } from '@/features/checkout/service';

export const dynamic = 'force-dynamic';

/**
 * Places a Cash-on-Delivery order.
 *
 * The request body contains delivery details only. The cart capability cookie decides
 * which lines are ordered; BMS recalculates price, stock, coupon, delivery charge and
 * the final collectable amount. Retries reuse a stable Idempotency-Key so a network
 * timeout cannot produce a duplicate order.
 */
export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'checkout.order', limit: 8, windowMs: 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, placeOrderRequestSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const { order } = await placeOrder(parsed.data);
    return apiOk({
      order: {
        id: order.id,
        code: order.code,
        status: order.status ?? undefined,
        statusLabel: order.statusLabel ?? undefined,
        paymentMethod: order.paymentMethod ?? 'COD',
        paymentStatus: order.paymentStatus ?? 'UNPAID',
        currency: order.currency ?? 'BDT',
        subtotal: order.subtotal ?? undefined,
        discount: order.discount ?? undefined,
        deliveryCharge: order.deliveryCharge ?? undefined,
        customerCollectable: order.customerCollectable ?? order.total ?? undefined,
        createdAt: order.createdAt ?? undefined,
        items: order.items ?? [],
      },
    });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
