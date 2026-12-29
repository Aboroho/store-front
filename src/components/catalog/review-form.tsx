'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label, FieldError } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { cn } from '@/lib/utils/cn';

export function ReviewForm({
  productId,
  productSlug,
  isSignedIn,
  customerName,
}: {
  productId: string;
  productSlug: string;
  isSignedIn: boolean;
  customerName?: string;
}) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [authorName, setAuthorName] = useState(customerName ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { showToast } = useToast();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (rating < 1) nextErrors.rating = 'Choose a rating.';
    if (body.trim().length < 3) nextErrors.body = 'Tell us a little about the piece.';
    if (!isSignedIn && authorName.trim().length < 2) nextErrors.authorName = 'Enter your name.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: {
          productId,
          productSlug,
          rating,
          body: body.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(!isSignedIn && authorName.trim() ? { authorName: authorName.trim() } : {}),
        },
      });
      setSubmitted(true);
      showToast('Thank you — your review has been sent for moderation.');
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : 'We could not send your review just now.';
      showToast(message, 'error');
      if (error instanceof ApiClientError && error.fieldErrors) setErrors(error.fieldErrors);
    } finally {
      setPending(false);
    }
  };

  if (submitted) {
    return (
      <div>
        <p className="text-[0.9375rem] font-medium text-ink">Thank you for your review</p>
        <p className="mt-1 text-[0.875rem] leading-relaxed text-ink-soft">
          Reviews are moderated before they appear, so yours may take a little while to show up.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <h3 className="font-display text-xl text-ink">Write a review</h3>
      <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-soft">
        Reviews are checked before they are published. Only your name and review are shown.
      </p>

      <fieldset className="mt-4">
        <legend className="mb-1.5 text-[0.8125rem] font-medium text-ink">Rating</legend>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              aria-label={`${star} star${star > 1 ? 's' : ''}`}
              aria-pressed={rating === star}
              className="p-0.5"
            >
              <svg
                viewBox="0 0 20 20"
                className={cn('h-6 w-6 transition-colors', star <= rating ? 'text-primary' : 'text-line-strong')}
                aria-hidden="true"
              >
                <path
                  d="M10 1.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"
                  fill={star <= rating ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
            </button>
          ))}
        </div>
        <FieldError>{errors.rating}</FieldError>
      </fieldset>

      {!isSignedIn ? (
        <div className="mt-3">
          <Label htmlFor="review-name">Your name</Label>
          <Input
            id="review-name"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            autoComplete="name"
            aria-invalid={Boolean(errors.authorName)}
            aria-describedby={errors.authorName ? 'review-name-error' : undefined}
          />
          <FieldError id="review-name-error">{errors.authorName}</FieldError>
        </div>
      ) : null}

      <div className="mt-3">
        <Label htmlFor="review-title">Title (optional)</Label>
        <Input
          id="review-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
        />
      </div>

      <div className="mt-3">
        <Label htmlFor="review-body">Your review</Label>
        <Textarea
          id="review-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={4}
          maxLength={2000}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={errors.body ? 'review-body-error' : undefined}
        />
        <FieldError id="review-body-error">{errors.body}</FieldError>
      </div>

      <Button type="submit" className="mt-4" disabled={pending}>
        {pending ? 'Sending…' : 'Submit review'}
      </Button>
    </form>
  );
}
