import { z } from 'zod';
import { guardMutation, readJson, assertCsrf } from '@/lib/api/guard';
import { isPublicApiError } from '@/lib/api/public-error';
import { apiError, apiFail, apiOk } from '@/lib/api/responses';
import { addToCart, removeCartLine, updateCartLine } from '@/features/cart/service';

export const dynamic = 'force-dynamic';

const metaSchema = z
  .object({
    title: z.string().min(1).max(180),
    variant: z.string().max(180).optional(),
    imageUrl: z.string().max(600).optional(),
    productSlug: z.string().max(180).optional(),
    sku: z.string().max(120).optional(),
  })
  .strict();

const addSchema = z
  .object({
    stockItemId: z.string().min(1).max(120),
    quantity: z.number().int().min(1).max(20).default(1),
    meta: metaSchema.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    stockItemId: z.string().min(1).max(120),
    quantity: z.number().int().min(0).max(20),
  })
  .strict();

const removeSchema = z.object({ stockItemId: z.string().min(1).max(120) }).strict();

/** Only allow image URLs that are remote http(s); the client never supplies prices. */
function sanitizeMeta(meta?: z.infer<typeof metaSchema>) {
  if (!meta) return undefined;
  let imageUrl = meta.imageUrl;
  if (imageUrl) {
    try {
      const url = new URL(imageUrl);
      const isPrivate = /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
        url.hostname,
      );
      if (!/^https?:$/.test(url.protocol) || isPrivate) imageUrl = undefined;
    } catch {
      imageUrl = undefined;
    }
  }
  return { ...meta, imageUrl };
}

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'cart.add', limit: 90 });
  if (guarded) return guarded;

  const parsed = await readJson(request, addSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const cart = await addToCart({
      stockItemId: parsed.data.stockItemId,
      quantity: parsed.data.quantity,
      meta: sanitizeMeta(parsed.data.meta),
    });
    return apiOk({ cart });
  } catch (error) {
    if (isPublicApiError(error)) return apiError(error);
    return apiError(error, 'UNAVAILABLE');
  }
}

export async function PATCH(request: Request) {
  const guarded = guardMutation({ request, scope: 'cart.update', limit: 120 });
  if (guarded) return guarded;

  const parsed = await readJson(request, updateSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const cart =
      parsed.data.quantity <= 0
        ? await removeCartLine(parsed.data.stockItemId)
        : await updateCartLine(parsed.data.stockItemId, parsed.data.quantity);
    return apiOk({ cart });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}

export async function DELETE(request: Request) {
  const csrfFailure = assertCsrf(request);
  if (csrfFailure) return csrfFailure;
  const guarded = guardMutation({ request, scope: 'cart.remove', limit: 120 });
  if (guarded) return guarded;

  const parsed = await readJson(request, removeSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const cart = await removeCartLine(parsed.data.stockItemId);
    return apiOk({ cart });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}

export async function GET() {
  return apiFail(405, 'METHOD_NOT_ALLOWED', 'Use GET /api/cart to read the cart.');
}
