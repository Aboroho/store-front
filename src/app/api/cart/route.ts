import { NextResponse } from 'next/server';
import { guardMutation, guardRead } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { getCartForDisplay } from '@/features/cart/service';
import { deleteCart } from '@/lib/bms/endpoints';
import { clearCartCookie, getStoredCart } from '@/lib/session/cart';

export const dynamic = 'force-dynamic';

/** Current cart (BMS is authoritative). */
export async function GET(request: Request) {
  const limited = guardRead({ request, scope: 'cart.read', limit: 240 });
  if (limited) return limited;

  try {
    const cart = await getCartForDisplay();
    return apiOk({ cart });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}

/** Discard the whole cart. */
export async function DELETE(request: Request) {
  const guarded = guardMutation({ request, scope: 'cart.delete', limit: 20 });
  if (guarded) return guarded;

  try {
    const stored = await getStoredCart();
    if (stored) {
      try {
        await deleteCart(stored);
      } catch {
        // Even if BMS already expired the cart, the local capability must be discarded.
      }
    }
    await clearCartCookie();
    return NextResponse.json({ ok: true, data: { cart: null } }, { status: 200 });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
