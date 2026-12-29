import { z } from 'zod';
import { guardMutation, guardRead, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { getWishlistItems, toggleWishlist } from '@/features/wishlist/service';

export const dynamic = 'force-dynamic';

const wishlistActionSchema = z
  .object({
    productId: z.string().min(1).max(120),
    action: z.enum(['add', 'remove']),
  })
  .strict();

export async function GET(request: Request) {
  const limited = guardRead({ request, scope: 'wishlist.read', limit: 120 });
  if (limited) return limited;
  try {
    const items = await getWishlistItems();
    return apiOk({ items });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'wishlist.write', limit: 60 });
  if (guarded) return guarded;

  const parsed = await readJson(request, wishlistActionSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const items = await toggleWishlist(parsed.data.productId, parsed.data.action);
    return apiOk({ items, inWishlist: parsed.data.action === 'add' });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
