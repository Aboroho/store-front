import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { login } from '@/features/customer/service';
import { normalizeBdPhone } from '@/features/checkout/schema';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    login: z.string().trim().min(3).max(191),
    password: z.string().min(1).max(128),
  })
  .strict();

export async function POST(request: Request) {
  // Tight limit: this endpoint is a credential-entry surface.
  const guarded = guardMutation({ request, scope: 'account.login', limit: 8, windowMs: 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  const rawLogin = parsed.data.login;
  const identifier = /^[+\d][\d\s-]{5,}$/.test(rawLogin)
    ? (normalizeBdPhone(rawLogin) ?? rawLogin)
    : rawLogin;

  try {
    await login({ login: identifier, password: parsed.data.password });
    return apiOk({ signedIn: true });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}
