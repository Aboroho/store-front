import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { editAddress, removeAddress } from '@/features/customer/service';
import { addressInputSchema } from '../route';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const guarded = guardMutation({ request, scope: 'account.addresses.update', limit: 30 });
  if (guarded) return guarded;

  const { id } = await context.params;
  const parsed = await readJson(request, addressInputSchema);
  if ('response' in parsed) return parsed.response;

  try {
    await editAddress(id, parsed.data);
    return apiOk({ updated: true });
  } catch (error) {
    return apiError(error, 'VALIDATION');
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const guarded = guardMutation({ request, scope: 'account.addresses.delete', limit: 30 });
  if (guarded) return guarded;

  const { id } = await context.params;
  try {
    await removeAddress(id);
    return apiOk({ deleted: true });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
