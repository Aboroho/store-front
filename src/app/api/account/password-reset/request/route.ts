import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiOk } from '@/lib/api/responses';
import { sendPasswordReset } from '@/features/customer/service';

export const dynamic = 'force-dynamic';

const schema = z.object({ email: z.string().trim().email().max(191) }).strict();

export async function POST(request: Request) {
  const guarded = guardMutation({
    request,
    scope: 'account.reset.request',
    limit: 5,
    windowMs: 15 * 60_000,
  });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    await sendPasswordReset(parsed.data.email);
  } catch (error) {
    // BMS deliberately returns the same result whether or not the address exists;
    // never leak a different outcome from this layer either.
    void error;
  }

  return apiOk({
    requested: true,
    message: 'If that email is registered, a reset link has been sent.',
  });
}
