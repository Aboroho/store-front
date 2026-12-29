import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { getConsent, saveConsent } from '@/lib/session/consent';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    analytics: z.enum(['granted', 'denied']),
    marketing: z.enum(['granted', 'denied']).optional(),
  })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'consent.write', limit: 30 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    const record = await saveConsent({
      analytics: parsed.data.analytics,
      marketing: parsed.data.marketing ?? parsed.data.analytics,
    });
    return apiOk({ consent: record });
  } catch (error) {
    return apiError(error, 'UNKNOWN');
  }
}

export async function GET() {
  const consent = await getConsent();
  return apiOk({ consent });
}
