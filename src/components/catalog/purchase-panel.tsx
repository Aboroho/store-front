'use client';

import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { WishlistButton } from '@/components/wishlist/wishlist-button';
import { useToast } from '@/components/ui/toast';
import { useAnalytics } from '@/components/analytics/analytics-provider';
import { dispatchCartUpdated } from '@/components/layout/cart-count-sync';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { defaultSelection, findVariant, isValueAvailable } from '@/features/catalog/variant-selection';
import type { ProductDetailView } from '@/features/catalog/types';
import { formatMoney } from '@/lib/utils/money';
import { cn } from '@/lib/utils/cn';

interface CartResponse {
  cart: { itemCount: number } | null;
}

const MAX_QUANTITY = 10;

export function PurchasePanel({
  product,
  initialSaved,
  codEnabled,
  onVariantImageChange,
  onGalleryRequest,
}: {
  product: ProductDetailView;
  initialSaved: boolean;
  /** `site.codEnabled` from BMS — the storefront never promises a payment method it cannot take. */
  codEnabled: boolean;
  onVariantImageChange?: (imageUrl: string | undefined) => void;
  onGalleryRequest?: () => void;
}) {
  const [selection, setSelection] = useState(() =>
    defaultSelection(product.variants, product.attributeGroups),
  );
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const { showToast } = useToast();
  const { track } = useAnalytics();

  const variant = useMemo(
    () => findVariant(product.variants, selection),
    [product.variants, selection],
  );

  useEffect(() => {
    onVariantImageChange?.(variant?.imageUrl);
  }, [variant?.imageUrl, onVariantImageChange]);

  // Live availability for the variants shown: stock can change while the page is open.
  useEffect(() => {
    const ids = product.variants.slice(0, 60).map((entry) => entry.stockItemId);
    if (ids.length === 0) return;
    let cancelled = false;
    const controller = new AbortController();
    const readCsrf = () =>
      document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('tasnim_csrf='))
        ?.split('=')[1] ?? '';

    fetch('/api/availability', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': decodeURIComponent(readCsrf()),
      },
      body: JSON.stringify({ stockItemIds: ids }),
      credentials: 'same-origin',
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { data?: { items?: Array<{ stockItemId?: string; inStock?: boolean }> } } | null) => {
        if (cancelled || !payload?.data?.items) return;
        const next: Record<string, boolean> = {};
        for (const item of payload.data.items) {
          if (item.stockItemId) next[item.stockItemId] = item.inStock === true;
        }
        setAvailability(next);
      })
      .catch(() => {
        /* Availability is advisory; BMS re-validates at cart and order time. */
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [product.variants]);

  const isAvailable = (stockItemId: string) =>
    availability[stockItemId] ?? variant?.inStock ?? false;

  const selectedInStock = variant ? isAvailable(variant.stockItemId) : false;
  const maxQuantity = Math.max(
    1,
    Math.min(MAX_QUANTITY, variant?.available && variant.available > 0 ? variant.available : MAX_QUANTITY),
  );

  const addToCart = async () => {
    if (!variant) {
      showToast('Choose an option first.', 'error');
      return;
    }
    if (!selectedInStock) {
      showToast('That option is out of stock. Try another.', 'error');
      return;
    }
    setPending(true);
    try {
      const data = await apiFetch<CartResponse>('/api/cart/items', {
        method: 'POST',
        body: {
          stockItemId: variant.stockItemId,
          quantity,
          meta: {
            title: product.title,
            variant: variant.label,
            imageUrl: variant.imageUrl ?? product.images[0]?.url,
            productSlug: product.slug,
            sku: variant.sku,
          },
        },
      });
      dispatchCartUpdated(data.cart?.itemCount ?? 0);
      track('AddToCart', {
        content_ids: [variant.stockItemId],
        content_name: product.title,
        content_type: 'product',
        value: variant.price,
        currency: 'BDT',
        path: `/products/${product.slug}`,
      });
      showToast('Added to your bag');
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : 'We could not add this item just now.';
      showToast(message, 'error');
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {product.discountPercent ? <Badge tone="sale">-{product.discountPercent}%</Badge> : null}
        {variant && !selectedInStock ? <Badge tone="neutral">Out of stock</Badge> : null}
        {product.category ? (
          <span className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">
            {product.category}
          </span>
        ) : null}
      </div>

      <h1 className="mt-2 font-display text-[1.875rem] leading-tight text-ink md:text-[2.5rem]">
        {product.title}
      </h1>

      {product.shortDescription ? (
        <p className="mt-2 max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft">
          {product.shortDescription}
        </p>
      ) : null}

      <div className="mt-4">
        <Price
          value={variant?.price ?? product.priceFrom}
          compareAt={variant?.compareAtPrice ?? product.compareAtPrice}
          size="xl"
        />
        <p className="mt-1.5 text-[0.75rem] leading-relaxed text-ink-soft">
          {codEnabled ? 'Cash on delivery available.' : 'Payment is confirmed by our team.'}{' '}
          Delivery is added at checkout.
        </p>
      </div>

      {product.attributeGroups.length > 0 ? (
        <div className="mt-6 space-y-4">
          {product.attributeGroups.map((group) => {
            const selectedValue = selection[group.name];
            return (
              <fieldset key={group.name}>
                <legend className="mb-2 flex w-full items-center justify-between text-[0.8125rem] font-medium text-ink">
                  <span>
                    {group.name}
                    {selectedValue ? (
                      <span className="ml-2 font-normal text-ink-soft">: {selectedValue}</span>
                    ) : null}
                  </span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {group.values.map((value) => {
                    const available = isValueAvailable(
                      product.variants,
                      selection,
                      group.name,
                      value.value,
                    );
                    const selected = selectedValue === value.value;
                    return (
                      <button
                        key={value.value}
                        type="button"
                        onClick={() => setSelection((current) => ({ ...current, [group.name]: value.value }))}
                        aria-pressed={selected}
                        disabled={!available}
                        className={cn(
                          'min-h-11 min-w-12 rounded-[2px] border px-3.5 text-[0.875rem] transition-colors',
                          selected
                            ? 'border-primary bg-primary text-white'
                            : 'border-line-strong text-ink hover:border-primary hover:text-primary',
                          !available && 'cursor-not-allowed border-line text-ink-soft/60 line-through hover:border-line hover:text-ink-soft/60',
                        )}
                      >
                        {value.value}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : null}

      <p aria-live="polite" className="sr-only">
        {variant && selectedInStock ? `${variant.label} in stock` : 'Selected option is out of stock'}
      </p>

      <div className="mt-6 flex items-center gap-3">
        <div className="inline-flex h-12 items-center rounded-[2px] border border-line-strong">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            disabled={quantity <= 1}
            className="inline-flex h-full w-11 items-center justify-center text-ink transition-colors hover:text-primary disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span aria-live="polite" className="w-8 text-center text-[0.9375rem] tabular-nums">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
            disabled={quantity >= maxQuantity}
            className="inline-flex h-full w-11 items-center justify-center text-ink transition-colors hover:text-primary disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {variant && selectedInStock && variant.available > 0 && variant.available <= 3 ? (
          <p className="text-[0.8125rem] font-medium text-warning">
            Only {variant.available} left in this option
          </p>
        ) : null}
      </div>

      <div className="mt-4 hidden gap-3 md:flex">
        <Button size="lg" onClick={addToCart} disabled={pending || !selectedInStock} block>
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          {pending ? 'Adding…' : selectedInStock ? 'Add to bag' : 'Out of stock'}
        </Button>
        <WishlistButton productId={product.id} initialSaved={initialSaved} variant="full" className="shrink-0" />
      </div>

      {/*
        Mobile sticky purchase bar. It sits exactly one bottom-nav height above the
        fixed tab bar and inherits the device safe-area inset through that offset, so
        the two never overlap nor float over the home indicator.
      */}
      <div
        className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] z-30 border-t border-line bg-surface/95 px-4 py-2.5 shadow-[0_-6px_24px_-18px_rgb(41_35_38/0.5)] backdrop-blur-md md:hidden"
        data-testid="pdp-sticky-bar"
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onGalleryRequest?.();
              document.getElementById('pdp-gallery')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-[0.75rem] text-ink-soft">
              {variant ? variant.label : product.title}
            </p>
            <p className="text-[0.9375rem] font-medium tabular-nums text-ink">
              {formatMoney(variant?.price ?? product.priceFrom)}
            </p>
          </button>
          <Button
            onClick={addToCart}
            disabled={pending || !selectedInStock}
            className="min-h-11 min-w-[9.5rem]"
          >
            {pending ? 'Adding…' : selectedInStock ? 'Add to bag' : 'Out of stock'}
          </Button>
        </div>
      </div>
    </div>
  );
}
