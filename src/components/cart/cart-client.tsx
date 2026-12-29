'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { TrackEvent } from '@/components/analytics/track-event';
import { dispatchCartUpdated } from '@/components/layout/cart-count-sync';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { formatMoney } from '@/lib/utils/money';
import type { CartView } from '@/features/cart/types';
import { cn } from '@/lib/utils/cn';

interface CartResponse {
  cart: CartView | null;
}

export function CartClient({
  initialCart,
  codEnabled = true,
}: {
  initialCart: CartView;
  /** `site.codEnabled` from BMS. */
  codEnabled?: boolean;
}) {
  const [cart, setCart] = useState<CartView>(initialCart);
  const [busyLine, setBusyLine] = useState<string | null>(null);
  const [coupon, setCoupon] = useState('');
  const [couponPending, setCouponPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const router = useRouter();

  const applyCart = (next: CartView | null) => {
    if (!next) {
      router.push('/cart');
      return;
    }
    setCart(next);
    dispatchCartUpdated(next.itemCount);
  };

  const updateQuantity = async (stockItemId: string, quantity: number) => {
    setBusyLine(stockItemId);
    setError(null);
    // Optimistic quantity; the server response replaces it immediately.
    setCart((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.stockItemId === stockItemId ? { ...line, quantity: Math.max(1, quantity) } : line,
      ),
    }));
    try {
      const data = await apiFetch<CartResponse>('/api/cart/items', {
        method: 'PATCH',
        body: { stockItemId, quantity },
      });
      applyCart(data.cart);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : 'We could not update your bag just now.',
      );
      const refresh = await apiFetch<CartResponse>('/api/cart').catch(() => null);
      if (refresh?.cart) applyCart(refresh.cart);
    } finally {
      setBusyLine(null);
    }
  };

  const removeLine = async (stockItemId: string) => {
    setBusyLine(stockItemId);
    setError(null);
    try {
      const data = await apiFetch<CartResponse>('/api/cart/items', {
        method: 'DELETE',
        body: { stockItemId },
      });
      applyCart(data.cart);
      showToast('Item removed from your bag');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'We could not remove that item.');
    } finally {
      setBusyLine(null);
    }
  };

  const applyCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!coupon.trim()) return;
    setCouponPending(true);
    setError(null);
    try {
      const data = await apiFetch<CartResponse>('/api/cart/coupon', {
        method: 'POST',
        body: { code: coupon.trim() },
      });
      applyCart(data.cart);
      showToast('Coupon applied');
      setCoupon('');
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : 'That coupon could not be applied.',
      );
    } finally {
      setCouponPending(false);
    }
  };

  const removeCoupon = async () => {
    setCouponPending(true);
    setError(null);
    try {
      const data = await apiFetch<CartResponse>('/api/cart/coupon', { method: 'DELETE' });
      applyCart(data.cart);
      showToast('Coupon removed');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'We could not remove the coupon.');
    } finally {
      setCouponPending(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
      <div>
        {error ? (
          <Alert tone="danger" className="mb-4">
            {error}
          </Alert>
        ) : null}

        {cart.hasUnavailableItems ? (
          <Alert tone="warning" title="Some items need attention" className="mb-4">
            One or more items are no longer available in the quantity you selected. Reduce the
            quantity or remove the item to continue.
          </Alert>
        ) : null}

        <ul className="divide-y divide-line border-y border-line">
          {cart.lines.map((line) => (
            <li key={line.stockItemId} className="flex gap-3 py-4 md:gap-5 md:py-5">
              <Link
                href={line.productSlug ? `/products/${line.productSlug}` : '/products'}
                className="relative h-[6.5rem] w-[5rem] shrink-0 overflow-hidden rounded-[3px] bg-muted md:h-[8rem] md:w-[6.25rem]"
              >
                {line.imageUrl ? (
                  // Plain <img>: the URL is product metadata, and this avoids an image
                  // optimiser round-trip for every cart line.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={line.imageUrl}
                    alt={line.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : null}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[0.9375rem] leading-snug text-ink">
                      <Link
                        href={line.productSlug ? `/products/${line.productSlug}` : '/products'}
                        className="transition-colors hover:text-primary"
                      >
                        {line.title}
                      </Link>
                    </h2>
                    {line.variant ? (
                      <p className="mt-0.5 text-[0.8125rem] text-ink-soft">{line.variant}</p>
                    ) : null}
                    {!line.sufficient ? (
                      <p className="mt-1 text-[0.75rem] font-medium text-danger">
                        Only {line.available ?? 0} available
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.stockItemId)}
                    disabled={busyLine === line.stockItemId}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-muted hover:text-danger disabled:opacity-50"
                    aria-label={`Remove ${line.title}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                  <div className="inline-flex h-9 items-center rounded-[3px] border border-line-strong">
                    <button
                      type="button"
                      onClick={() => updateQuantity(line.stockItemId, line.quantity - 1)}
                      disabled={line.quantity <= 1 || busyLine === line.stockItemId}
                      className="inline-flex h-full w-8 items-center justify-center text-ink hover:text-primary disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <span className="w-7 text-center text-[0.875rem] tabular-nums" aria-live="polite">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(line.stockItemId, line.quantity + 1)}
                      disabled={busyLine === line.stockItemId}
                      className="inline-flex h-full w-8 items-center justify-center text-ink hover:text-primary disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-[0.9375rem] font-medium tabular-nums text-ink">
                      {formatMoney(line.lineTotal ?? line.unitPrice)}
                    </p>
                    {line.unitPrice ? (
                      <p className="text-[0.75rem] text-ink-soft">{formatMoney(line.unitPrice)} each</p>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-6">
          <Link
            href="/products"
            className="inline-flex items-center gap-2 text-[0.8125rem] font-medium uppercase tracking-[0.12em] text-ink transition-colors hover:text-primary"
          >
            Continue shopping
          </Link>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[4px] border border-line bg-surface p-5">
          <h2 className="font-display text-xl text-ink">Order summary</h2>

          <dl className="mt-4 space-y-2 text-[0.875rem]">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums text-ink">{formatMoney(cart.totals.subtotal)}</dd>
            </div>
            {cart.totals.discount && cart.totals.discount !== '0.00' ? (
              <div className="flex justify-between text-success">
                <dt>Discount{cart.totals.couponCode ? ` (${cart.totals.couponCode})` : ''}</dt>
                <dd className="tabular-nums">−{formatMoney(cart.totals.discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-ink-soft">Delivery</dt>
              <dd className="text-right text-[0.8125rem] text-ink-soft">
                Calculated at checkout
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-[0.75rem] leading-relaxed text-ink-soft">
            Delivery is added at checkout once your district is chosen, and confirmed on your order.
          </p>

          <div className="mt-5">
            {cart.totals.couponCode ? (
              <div className="flex items-center justify-between rounded-[3px] border border-line px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-ink">
                  <Tag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {cart.totals.couponCode}
                  {cart.totals.couponValid === false ? (
                    <span className="text-danger"> · not applied</span>
                  ) : null}
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  disabled={couponPending}
                  className="text-[0.75rem] text-ink-soft underline underline-offset-2 hover:text-primary"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={applyCoupon} className="flex gap-2">
                <label htmlFor="coupon" className="sr-only">
                  Coupon code
                </label>
                <Input
                  id="coupon"
                  value={coupon}
                  onChange={(event) => setCoupon(event.target.value)}
                  placeholder="Coupon code"
                  autoComplete="off"
                  className="h-10 text-[0.875rem]"
                />
                <Button type="submit" variant="outline" disabled={couponPending} className="h-10 shrink-0 px-4">
                  {couponPending ? '…' : 'Apply'}
                </Button>
              </form>
            )}
          </div>

          <Button asChild size="lg" block className={cn('mt-5', cart.hasUnavailableItems && 'pointer-events-none opacity-50')}>
            <Link href="/checkout">Checkout</Link>
          </Button>

          <p className="mt-3 text-center text-[0.75rem] text-ink-soft">
            {codEnabled ? 'Cash on delivery — no online payment.' : 'Our team confirms payment with you.'}
          </p>
        </div>
      </aside>

      {/*
        Mobile checkout bar, one bottom-nav height above the tab bar. The inline
        summary is hidden below `lg` so the total is never shown twice.
      */}
      <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] z-30 border-t border-line bg-surface/95 px-4 py-2.5 shadow-[0_-6px_24px_-18px_rgb(41_35_38/0.5)] backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[0.6875rem] uppercase tracking-[0.12em] text-ink-soft">Subtotal</p>
            <p className="text-[0.9375rem] font-medium tabular-nums text-ink">
              {formatMoney(cart.totals.subtotal)}
            </p>
          </div>
          <Button asChild className="min-h-11 min-w-[9.5rem]">
            <Link
              href="/checkout"
              className={cn(
                'inline-flex items-center justify-center',
                cart.hasUnavailableItems && 'pointer-events-none opacity-50',
              )}
              aria-disabled={cart.hasUnavailableItems || undefined}
            >
              Checkout
            </Link>
          </Button>
        </div>
      </div>

      <div className="h-[calc(var(--bottom-nav-height)+3.75rem)] lg:hidden" aria-hidden="true" />

      <TrackEvent
        event="ViewCart"
        payload={{
          content_ids: cart.lines.map((line) => line.stockItemId).slice(0, 50),
          value: cart.totals.subtotal,
          currency: 'BDT',
          path: '/cart',
        }}
      />
    </div>
  );
}
