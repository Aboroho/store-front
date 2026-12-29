import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { cancelMyOrder } from '@/features/orders/service';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    orderId: z.string().min(1).max(120),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.orders.cancel', limit: 6, windowMs: 10 * 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    await cancelMyOrder(parsed.data.orderId, parsed.data.reason);
    return apiOk({
      cancelled: true,
      message:
        'Your cancellation request was sent. Updates appear in your order timeline once our team processes it.',
    });
  } catch (error) {
    return apiError(error, 'CONFLICT');
  }
}
