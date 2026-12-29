import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiFail, apiOk } from '@/lib/api/responses';
import { register } from '@/features/customer/service';
import { normalizeBdPhone } from '@/features/checkout/schema';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    name: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(191),
    phone: z.string().trim().min(6).max(32),
    password: z.string().min(10).max(128),
  })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.register', limit: 5, windowMs: 10 * 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  const phone = normalizeBdPhone(parsed.data.phone);
  if (!phone) {
    return apiFail(422, 'VALIDATION', 'Enter a valid Bangladeshi mobile number.', {
      fieldErrors: { phone: 'Enter a valid mobile number.' },
    });
  }

  try {
    await register({ ...parsed.data, phone });
    return apiOk({ registered: true });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}
