import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { resetPassword } from '@/features/customer/service';

export const dynamic = 'force-dynamic';

const schema = z
  .object({ token: z.string().min(1).max(500), password: z.string().min(10).max(128) })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.reset.confirm', limit: 8, windowMs: 15 * 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    await resetPassword(parsed.data.token, parsed.data.password);
    return apiOk({ reset: true });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}
