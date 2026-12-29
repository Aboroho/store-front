import { guardRead } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { listUpazilas } from '@/features/checkout/locations';

export const dynamic = 'force-dynamic';

/** Upazila list for the selected district (names come from BMS `/locations`). */
export async function GET(request: Request) {
  const limited = guardRead({ request, scope: 'locations.read', limit: 120 });
  if (limited) return limited;

  const district = new URL(request.url).searchParams.get('district')?.trim() ?? '';
  if (!district) return apiOk({ district: '', upazilas: [] });

  try {
    const upazilas = await listUpazilas(district);
    return apiOk({ district, upazilas });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
