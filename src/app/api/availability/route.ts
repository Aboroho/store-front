import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { getBulkAvailability } from '@/lib/bms/endpoints';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    stockItemIds: z.array(z.string().min(1).max(120)).min(1).max(100),
  })
  .strict();

/**
 * Live availability for the variants currently shown. Stock is treated as advisory
 * until BMS validates the cart / order; internal stock figures are never exposed.
 */
export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'availability.read', limit: 90 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    const response = await getBulkAvailability({ stockItemIds: parsed.data.stockItemIds });
    return apiOk({
      items: response.items.map((item) => ({
        stockItemId: item.stockItemId ?? undefined,
        sku: item.sku ?? undefined,
        available: item.available ?? 0,
        inStock: item.inStock === true,
      })),
    });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
