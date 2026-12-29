import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { trackOrderAsGuest } from '@/features/orders/service';
import { normalizeBdPhone } from '@/features/checkout/schema';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    code: z.string().trim().min(3).max(60),
    phone: z.string().trim().min(6).max(32),
  })
  .strict();

/**
 * Guest order tracking. POST keeps the phone number out of URLs, logs and referrers.
 * Wrong order code and wrong phone return the same response.
 */
export async function POST(request: Request) {
  const guarded = guardMutation({
    request,
    scope: 'orders.track.guest',
    limit: 6,
    windowMs: 60_000,
  });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  const phone = normalizeBdPhone(parsed.data.phone);
  if (!phone) {
    return apiOk({ order: null, message: 'We could not find an order with those details.' });
  }

  try {
    const order = await trackOrderAsGuest(parsed.data.code.toUpperCase(), phone);
    return apiOk({
      order,
      message: order ? null : 'We could not find an order with those details.',
    });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
