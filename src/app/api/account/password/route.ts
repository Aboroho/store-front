import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { changeAccountPassword } from '@/features/customer/service';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(10).max(128),
  })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.password', limit: 6, windowMs: 10 * 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    await changeAccountPassword(parsed.data);
    return apiOk({ changed: true });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}
