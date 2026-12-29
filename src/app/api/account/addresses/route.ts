import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { createAddress } from '@/features/customer/service';

export const dynamic = 'force-dynamic';

export const addressInputSchema = z
  .object({
    label: z.string().trim().max(80).optional(),
    addressLine: z.string().trim().min(3).max(500),
    district: z.string().trim().min(1).max(120),
    upazila: z.string().trim().max(120).optional(),
    postCode: z.string().trim().max(20).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.addresses', limit: 30 });
  if (guarded) return guarded;

  const parsed = await readJson(request, addressInputSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const address = await createAddress(parsed.data);
    return apiOk({ address });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}
