import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { applyCouponToCart, removeCouponFromCart } from '@/features/cart/service';

export const dynamic = 'force-dynamic';

const couponSchema = z.object({ code: z.string().trim().min(1).max(80) }).strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'cart.coupon', limit: 20, windowMs: 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, couponSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const cart = await applyCouponToCart(parsed.data.code);
    return apiOk({ cart });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}

export async function DELETE(request: Request) {
  const guarded = guardMutation({ request, scope: 'cart.coupon.remove', limit: 20 });
  if (guarded) return guarded;

  try {
    const cart = await removeCouponFromCart();
    return apiOk({ cart });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
