import { Stars } from '@/components/ui/feedback';
import { ReviewForm } from './review-form';
import type { ReviewSummaryView, ReviewView } from '@/features/reviews/types';

/**
 * Reviews. Only approved reviews returned by BMS are shown, and the summary reflects
 * exactly what BMS reports — no ratings are ever fabricated.
 */
export function ReviewSection({
  productId,
  productSlug,
  reviews,
  summary,
  isSignedIn,
  customerName,
}: {
  productId: string;
  productSlug: string;
  reviews: ReviewView[];
  summary: ReviewSummaryView;
  isSignedIn: boolean;
  customerName?: string;
}) {
  const total = summary.reviewCount;

  return (
    <section aria-labelledby="reviews-heading" className="mt-14 border-t border-line pt-10 md:mt-16">
      <div className="grid gap-8 md:grid-cols-[18rem_minmax(0,1fr)] md:gap-12">
        <div>
          <h2 id="reviews-heading" className="font-display text-2xl text-ink">
            Reviews
          </h2>
          {total > 0 && summary.averageRating ? (
            <>
              <div className="mt-3 flex items-center gap-2">
                <Stars rating={summary.averageRating} size={16} />
                <span className="text-[0.9375rem] font-medium tabular-nums text-ink">
                  {summary.averageRating.toFixed(1)}
                </span>
                <span className="text-[0.8125rem] text-ink-soft">
                  ({total} {total === 1 ? 'review' : 'reviews'})
                </span>
              </div>
              <ul className="mt-4 space-y-1.5">
                {(['5', '4', '3', '2', '1'] as const).map((rating) => {
                  const count = summary.breakdown[rating] ?? 0;
                  const percent = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <li key={rating} className="flex items-center gap-2 text-[0.75rem] text-ink-soft">
                      <span className="w-3 tabular-nums">{rating}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full rounded-full bg-primary/70"
                          style={{ width: `${percent}%` }}
                        />
                      </span>
                      <span className="w-6 text-right tabular-nums">{count}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-soft">
              No published reviews yet. If you own this piece, your review would help the next
              shopper.
            </p>
          )}
        </div>

        <div>
          {reviews.length > 0 ? (
            <ul className="divide-y divide-line">
              {reviews.map((review) => (
                <li key={review.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars rating={review.rating} />
                    <span className="text-[0.8125rem] font-medium text-ink">{review.authorName}</span>
                    {review.verifiedPurchase ? (
                      <span className="text-[0.6875rem] uppercase tracking-[0.12em] text-success">
                        Verified purchase
                      </span>
                    ) : null}
                    {review.createdAt ? (
                      <time
                        dateTime={review.createdAt}
                        className="ml-auto text-[0.75rem] text-ink-soft"
                      >
                        {new Date(review.createdAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </time>
                    ) : null}
                  </div>
                  {review.title ? (
                    <h3 className="mt-2 text-[0.9375rem] font-medium text-ink">{review.title}</h3>
                  ) : null}
                  <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-soft">{review.body}</p>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-6 rounded-[4px] bg-muted/60 p-4 md:p-5">
            <ReviewForm
              productId={productId}
              productSlug={productSlug}
              isSignedIn={isSignedIn}
              customerName={customerName}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
