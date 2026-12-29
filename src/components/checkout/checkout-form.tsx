'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Phone, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Label, FieldError, FieldHint } from '@/components/ui/label';
import { Alert, Spinner } from '@/components/ui/feedback';
import { TrackEvent } from '@/components/analytics/track-event';
import { useAnalytics } from '@/components/analytics/analytics-provider';
import { dispatchCartUpdated } from '@/components/layout/cart-count-sync';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { checkoutFormSchema, type CheckoutFormValues } from '@/features/checkout/schema';
import type { CartView } from '@/features/cart/types';
import type { DistrictOption } from '@/features/checkout/locations';
import { formatMoney } from '@/lib/utils/money';
import { DELIVERY_ESTIMATES, POLICY_SUMMARY } from '@/config/commercial';

interface QuoteResponse {
  quote: {
    currency?: string;
    subtotal: string;
    discount?: string;
    deliveryCharge?: string;
    total?: string;
    coupon?: { code: string; valid?: boolean | null } | null;
    items?: Array<{ stockItemId: string; sufficient?: boolean | null }>;
  } | null;
}

interface OrderResponse {
  order: { code: string; statusLabel?: string; customerCollectable?: string };
}

interface CheckoutFormProps {
  cart: CartView;
  districts: DistrictOption[];
  defaults: {
    customerName?: string;
    customerPhone?: string;
    customerAltPhone?: string;
    addressLine?: string;
    district?: string;
    upazila?: string;
  };
}

export function CheckoutForm({ cart, districts, defaults }: CheckoutFormProps) {
  const router = useRouter();
  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    mode: 'onTouched',
    defaultValues: {
      customerName: defaults.customerName ?? '',
      customerPhone: defaults.customerPhone ?? '',
      customerAltPhone: defaults.customerAltPhone ?? '',
      deliveryAddress: defaults.addressLine ?? '',
      deliveryDistrict: defaults.district ?? '',
      deliveryUpazila: defaults.upazila ?? '',
      deliveryNote: '',
    },
  });

  const [upazilaData, setUpazilaData] = useState<{ district: string; list: string[] }>({
    district: '',
    list: [],
  });
  const [upazilaLoading, setUpazilaLoading] = useState(false);
  const [quote, setQuote] = useState<QuoteResponse['quote']>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { track } = useAnalytics();
  const shippingTracked = useRef(false);

  const district = useWatch({ control: form.control, name: 'deliveryDistrict' });

  // Upazila options are derived from the selected district; the list is stored with
  // the district it belongs to so a stale response can never leak into a new choice.
  const upazilas = upazilaData.district === district ? upazilaData.list : [];

  useEffect(() => {
    if (!district) return;
    const controller = new AbortController();
    let cancelled = false;
    const timer = setTimeout(async () => {
      setUpazilaLoading(true);
      try {
        const data = await apiFetch<{ district: string; upazilas: string[] }>(
          `/api/locations?district=${encodeURIComponent(district)}`,
          { signal: controller.signal },
        );
        if (!cancelled) setUpazilaData({ district, list: data.upazilas ?? [] });
      } catch {
        if (!cancelled) setUpazilaData({ district, list: [] });
      } finally {
        if (!cancelled) setUpazilaLoading(false);
      }
    }, 0);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [district]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      try {
        const data = await apiFetch<QuoteResponse>('/api/checkout/quote', {
          method: 'POST',
          body: district ? { district } : {},
          signal: controller.signal,
        });
        setQuote(data.quote);
        if (district && data.quote && !shippingTracked.current) {
          shippingTracked.current = true;
          track('AddShippingInfo', {
            value: data.quote.total ?? data.quote.subtotal,
            currency: 'BDT',
            path: '/checkout',
          });
        }
      } catch {
        // The quote is advisory: order placement recalculates everything server-side.
      } finally {
        setQuoteLoading(false);
      }
    }, district ? 250 : 0);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [district, track]);

  const onSubmit = form.handleSubmit(async (values) => {
    // A repeated submit is harmless: the server derives the same Idempotency-Key for
    // the same attempt, so BMS replays the original order instead of duplicating it.
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const data = await apiFetch<OrderResponse>('/api/checkout/order', {
        method: 'POST',
        body: values,
      });
      dispatchCartUpdated(0);
      router.replace(`/checkout/success?code=${encodeURIComponent(data.order.code)}`);
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        if (caught.fieldErrors) {
          for (const [field, message] of Object.entries(caught.fieldErrors)) {
            if (
              [
                'customerName',
                'customerPhone',
                'customerAltPhone',
                'deliveryAddress',
                'deliveryDistrict',
                'deliveryUpazila',
                'deliveryNote',
              ].includes(field)
            ) {
              form.setError(field as keyof CheckoutFormValues, { message });
            }
          }
        }
        setError({ message: caught.message, code: caught.code });
      } else {
        setError({ message: 'Something went wrong placing your order. Please try again.' });
      }
      setSubmitting(false);
    }
  });

  const subtotal = quote?.subtotal ?? cart.totals.subtotal;
  const discount = quote?.discount ?? cart.totals.discount;
  const deliveryCharge = quote?.deliveryCharge;
  const total = quote?.total;

  const insufficient = quote?.items?.some((item) => item.sufficient === false) ?? false;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
      <form onSubmit={onSubmit} noValidate id="checkout-form" className="space-y-8">
        {error ? (
          <Alert tone="danger" title="We could not place your order">
            <p>{error.message}</p>
            {error.code === 'UNAVAILABLE' ? (
              <p className="mt-2 text-[0.8125rem]">
                Your order may already have been received. Press <strong>Place order</strong> again
                to safely retry the same order, or check{' '}
                <Link href="/track-order" className="underline underline-offset-2">
                  order tracking
                </Link>{' '}
                in a few minutes.
              </p>
            ) : null}
            {error.code === 'STOCK_UNAVAILABLE' || error.code === 'CART_EXPIRED' ? (
              <p className="mt-2 text-[0.8125rem]">
                <Link href="/cart" className="underline underline-offset-2">
                  Review your bag
                </Link>{' '}
                before trying again.
              </p>
            ) : null}
          </Alert>
        ) : null}

        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="mb-3 flex items-center gap-2 font-display text-xl text-ink">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[0.6875rem] font-semibold text-white">
              1
            </span>
            Contact
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="customerName">Full name</Label>
              <Input
                id="customerName"
                autoComplete="name"
                {...form.register('customerName')}
                aria-invalid={Boolean(form.formState.errors.customerName)}
                aria-describedby={form.formState.errors.customerName ? 'customerName-error' : undefined}
              />
              <FieldError id="customerName-error">{form.formState.errors.customerName?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="customerPhone">Mobile number</Label>
              <Input
                id="customerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                {...form.register('customerPhone')}
                aria-invalid={Boolean(form.formState.errors.customerPhone)}
                aria-describedby="customerPhone-hint customerPhone-error"
              />
              <FieldHint id="customerPhone-hint">
                We call to confirm every order before dispatch.
              </FieldHint>
              <FieldError id="customerPhone-error">{form.formState.errors.customerPhone?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="customerAltPhone">Alternative number (optional)</Label>
              <Input
                id="customerAltPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                {...form.register('customerAltPhone')}
                aria-invalid={Boolean(form.formState.errors.customerAltPhone)}
                aria-describedby={form.formState.errors.customerAltPhone ? 'customerAltPhone-error' : undefined}
              />
              <FieldError id="customerAltPhone-error">
                {form.formState.errors.customerAltPhone?.message}
              </FieldError>
            </div>
          </div>
        </section>

        <section aria-labelledby="address-heading">
          <h2 id="address-heading" className="mb-3 flex items-center gap-2 font-display text-xl text-ink">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[0.6875rem] font-semibold text-white">
              2
            </span>
            Delivery address
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="deliveryAddress">Street address</Label>
              <Textarea
                id="deliveryAddress"
                rows={2}
                autoComplete="street-address"
                placeholder="House, road, area"
                {...form.register('deliveryAddress')}
                aria-invalid={Boolean(form.formState.errors.deliveryAddress)}
                aria-describedby={form.formState.errors.deliveryAddress ? 'deliveryAddress-error' : undefined}
              />
              <FieldError id="deliveryAddress-error">
                {form.formState.errors.deliveryAddress?.message}
              </FieldError>
            </div>
            <div>
              <Label htmlFor="deliveryDistrict">District</Label>
              <Select
                id="deliveryDistrict"
                {...form.register('deliveryDistrict')}
                aria-invalid={Boolean(form.formState.errors.deliveryDistrict)}
              >
                <option value="">Select district</option>
                {districts.map((option) => (
                  <option key={option.name} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </Select>
              <FieldError>{form.formState.errors.deliveryDistrict?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="deliveryUpazila">
                Upazila / thana {upazilaLoading ? <Spinner className="ml-1 text-ink-soft" /> : null}
              </Label>
              <Select
                id="deliveryUpazila"
                {...form.register('deliveryUpazila')}
                disabled={!district || upazilas.length === 0}
              >
                <option value="">{district ? 'Select upazila' : 'Select district first'}</option>
                {upazilas.map((upazila) => (
                  <option key={upazila} value={upazila}>
                    {upazila}
                  </option>
                ))}
              </Select>
              <FieldHint>Optional — helps the courier reach you faster.</FieldHint>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="deliveryNote">Delivery note (optional)</Label>
              <Textarea
                id="deliveryNote"
                rows={2}
                placeholder="Landmark, preferred delivery window…"
                {...form.register('deliveryNote')}
              />
              <FieldError>{form.formState.errors.deliveryNote?.message}</FieldError>
            </div>
          </div>
        </section>

        <section aria-labelledby="payment-heading">
          <h2 id="payment-heading" className="mb-3 flex items-center gap-2 font-display text-xl text-ink">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[0.6875rem] font-semibold text-white">
              3
            </span>
            Payment
          </h2>
          <div className="rounded-[4px] border border-line bg-surface p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[0.9375rem] font-medium text-ink">Cash on delivery</p>
                <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-ink-soft">
                  {POLICY_SUMMARY.cod} There is no online payment, so you pay the courier when your
                  order arrives.
                </p>
              </div>
            </div>
          </div>
        </section>
      </form>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[4px] border border-line bg-surface p-5">
          <h2 className="font-display text-xl text-ink">Order summary</h2>

          <ul className="mt-4 space-y-3">
            {cart.lines.map((line) => (
              <li key={line.stockItemId} className="flex gap-3">
                <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-[2px] bg-muted">
                  {line.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={line.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : null}
                  <span className="absolute right-0 top-0 inline-flex h-5 min-w-5 items-center justify-center rounded-bl-[2px] bg-ink/80 px-1 text-[0.6875rem] font-medium text-white">
                    {line.quantity}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.875rem] text-ink">{line.title}</p>
                  {line.variant ? (
                    <p className="truncate text-[0.75rem] text-ink-soft">{line.variant}</p>
                  ) : null}
                </div>
                <p className="text-[0.8125rem] tabular-nums text-ink">
                  {formatMoney(line.lineTotal ?? line.unitPrice)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[0.875rem]">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums text-ink">{formatMoney(subtotal)}</dd>
            </div>
            {discount && discount !== '0.00' ? (
              <div className="flex justify-between text-success">
                <dt>Discount{cart.totals.couponCode ? ` (${cart.totals.couponCode})` : ''}</dt>
                <dd className="tabular-nums">−{formatMoney(discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-ink-soft">Delivery</dt>
              <dd className="tabular-nums text-ink">
                {deliveryCharge ? formatMoney(deliveryCharge) : 'Select district'}
                {quoteLoading ? <Spinner className="ml-2 text-ink-soft" /> : null}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-[1.0625rem] font-medium">
              <dt>Total to pay</dt>
              <dd className="tabular-nums">{total ? formatMoney(total) : formatMoney(subtotal)}</dd>
            </div>
          </dl>

          {!deliveryCharge ? (
            <p className="mt-2 text-[0.75rem] leading-relaxed text-ink-soft">
              {DELIVERY_ESTIMATES.insideDhaka.charge} inside Dhaka,{' '}
              {DELIVERY_ESTIMATES.outsideDhaka.charge} elsewhere. The final charge is confirmed by
              our store before your order is accepted.
            </p>
          ) : null}

          {insufficient ? (
            <Alert tone="warning" className="mt-4">
              An item in your bag is no longer available. Please review your{' '}
              <Link href="/cart" className="underline underline-offset-2">
                bag
              </Link>{' '}
              before ordering.
            </Alert>
          ) : null}

          <Button
            type="submit"
            form="checkout-form"
            size="lg"
            block
            className="mt-5"
            disabled={submitting || insufficient}
          >
            {submitting ? (
              <>
                <Spinner /> Placing order…
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                Place order
              </>
            )}
          </Button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.75rem] text-ink-soft">
            <Phone className="h-3 w-3" aria-hidden="true" />
            We confirm every order by phone.
          </p>
        </div>
      </aside>

      <TrackEvent
        event="InitiateCheckout"
        payload={{
          content_ids: cart.lines.map((line) => line.stockItemId).slice(0, 50),
          value: cart.totals.subtotal,
          currency: 'BDT',
          path: '/checkout',
        }}
      />
    </div>
  );
}
