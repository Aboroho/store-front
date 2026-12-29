'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils/cn';

export function WishlistButton({
  productId,
  initialSaved = false,
  variant = 'icon',
  className,
  onToggled,
}: {
  productId: string;
  initialSaved?: boolean;
  variant?: 'icon' | 'full';
  className?: string;
  onToggled?: (saved: boolean) => void;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();

  const toggle = async () => {
    if (pending) return;
    setPending(true);
    const next = !saved;
    setSaved(next);
    try {
      await apiFetch('/api/wishlist', {
        method: 'POST',
        body: { productId, action: next ? 'add' : 'remove' },
      });
      showToast(next ? 'Saved to your wishlist' : 'Removed from your wishlist');
      onToggled?.(next);
    } catch (error) {
      setSaved(!next);
      showToast(
        (error as Error).message || 'We could not update your wishlist just now.',
        'error',
      );
    } finally {
      setPending(false);
    }
  };

  if (variant === 'full') {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={saved}
        className={cn(
          'inline-flex h-11 items-center justify-center gap-2 rounded-[4px] border border-line-strong px-5 text-sm font-medium text-ink transition-colors hover:border-primary hover:text-primary disabled:opacity-60',
          className,
        )}
      >
        <Heart
          className={cn('h-4 w-4', saved && 'fill-primary text-primary')}
          aria-hidden="true"
        />
        {saved ? 'Saved' : 'Save for later'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-ink shadow-[0_1px_6px_rgba(41,35,38,0.12)] backdrop-blur transition-colors hover:text-primary disabled:opacity-60',
        className,
      )}
    >
      <Heart className={cn('h-[1.05rem] w-[1.05rem]', saved && 'fill-primary text-primary')} aria-hidden="true" />
    </button>
  );
}
