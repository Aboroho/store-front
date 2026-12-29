import { z } from 'zod';
import { guardMutation, readJson } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { submitReview } from '@/features/reviews/service';

export const dynamic = 'force-dynamic';

const schema = z
  .object({
    productId: z.string().min(1).max(120),
    productSlug: z.string().min(1).max(200),
    rating: z.number().int().min(1).max(5),
    title: z.string().max(200).optional(),
    body: z.string().trim().min(3).max(2000),
    authorName: z.string().trim().min(2).max(150).optional(),
  })
  .strict();

export async function POST(request: Request) {
  const guarded = guardMutation({ request, scope: 'reviews.submit', limit: 6, windowMs: 60_000 });
  if (guarded) return guarded;

  const parsed = await readJson(request, schema);
  if ('response' in parsed) return parsed.response;

  try {
    await submitReview(parsed.data);
    return apiOk({
      submitted: true,
      message:
        'Thank you — your review has been received and will appear once it has been reviewed.',
    });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
