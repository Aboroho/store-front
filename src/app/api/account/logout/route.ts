import { guardMutation } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { logout } from '@/features/customer/service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'account.logout', limit: 30 });
  if (guarded) return guarded;

  try {
    await logout();
    return apiOk({ signedOut: true });
  } catch (error) {
    return apiError(error, 'UNKNOWN');
  }
}
