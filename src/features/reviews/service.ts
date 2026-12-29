import 'server-only';
import { revalidatePath } from 'next/cache';
import { createReview } from '@/lib/bms/endpoints';
import { PublicApiError } from '@/lib/api/public-error';
import { getCustomerToken } from '@/lib/session/customer';
import { getCustomer } from '@/lib/bms/endpoints';

export interface SubmitReviewInput {
  productId: string;
  productSlug: string;
  rating: number;
  title?: string;
  body: string;
  authorName?: string;
}

/**
 * Submits a review to BMS. Reviews always start as PENDING and appear publicly only
 * after moderation; `verifiedPurchase` is derived by BMS and never supplied here.
 */
export async function submitReview(input: SubmitReviewInput): Promise<void> {
  const customerToken = await getCustomerToken();
  let authorName = input.authorName?.trim();

  if (customerToken && !authorName) {
    try {
      const customer = await getCustomer({ customerToken });
      authorName = customer.name;
    } catch {
      // The review can still be submitted; the name is validated below.
    }
  }

  if (!authorName) {
    throw new PublicApiError('VALIDATION', 'Enter the name to show on your review.', {
      fieldErrors: { authorName: 'Enter your name.' },
    });
  }

  await createReview(input.productId, {
    rating: input.rating,
    body: input.body.trim(),
    ...(input.title?.trim() ? { title: input.title.trim() } : {}),
    authorName,
  });

  revalidatePath(`/products/${input.productSlug}`);
}
