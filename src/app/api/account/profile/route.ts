import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { updateProfile } from '@/features/customer/service';
import { normalizeBdPhone } from '@/features/checkout/schema';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    email: z.string().trim().email().max(191).optional(),
    phone: z.string().trim().min(6).max(32).optional(),
    altPhone: z.string().trim().max(32).nullable().optional(),
  })
  .strict();

export async function PATCH(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.profile', limit: 30 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  const phone = parsed.data.phone ? normalizeBdPhone(parsed.data.phone) : undefined;
  const altPhone =
    parsed.data.altPhone === null ? null : parsed.data.altPhone ? normalizeBdPhone(parsed.data.altPhone) : undefined;

  try {
    const customer = await updateProfile({
      ...parsed.data,
      ...(phone ? { phone } : {}),
      ...(altPhone !== undefined ? { altPhone } : {}),
    });
    return apiOk({ customer });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}
