'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label, FieldHint } from '@/components/ui/label';
import { Alert, EmptyState, Spinner } from '@/components/ui/feedback';
import { TrackingDetails } from './tracking-details';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import type { OrderTrackView } from '@/features/orders/types';

export function TrackOrderForm({
  initialCode = '',
  initialPhone = '',
}: {
  initialCode?: string;
  initialPhone?: string;
}) {
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState(initialPhone);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderTrackView | null>(null);
  const [attempted, setAttempted] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setOrder(null);
    setAttempted(true);
    try {
      const data = await apiFetch<{ order: OrderTrackView | null; message?: string | null }>(
        '/api/track-order',
        { method: 'POST', body: { code: code.trim(), phone: phone.trim() } },
      );
      setOrder(data.order);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : 'We could not look up that order just now.',
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="grid gap-8 md:grid-cols-[22rem_minmax(0,1fr)] md:gap-12">
      <form onSubmit={submit} noValidate className="rounded-[4px] border border-line bg-surface p-5">
        <h2 className="font-display text-xl text-ink">Find your order</h2>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-soft">
          Use the order code from your confirmation and the mobile number you ordered with.
        </p>

        <div className="mt-4">
          <Label htmlFor="track-code">Order code</Label>
          <Input
            id="track-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="ORD-001042"
            autoComplete="off"
            autoCapitalize="characters"
            required
          />
        </div>

        <div className="mt-3">
          <Label htmlFor="track-phone">Mobile number</Label>
          <Input
            id="track-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="01XXXXXXXXX"
            autoComplete="tel"
            required
          />
          <FieldHint>Use the exact number you entered at checkout.</FieldHint>
        </div>

        <Button type="submit" block className="mt-5" disabled={pending || !code.trim() || !phone.trim()}>
          {pending ? (
            <>
              <Spinner /> Looking up…
            </>
          ) : (
            'Track order'
          )}
        </Button>

        {error ? (
          <Alert tone="danger" className="mt-4">
            {error}
          </Alert>
        ) : null}
      </form>

      <div aria-live="polite">
        {order ? (
          <TrackingDetails order={order} />
        ) : attempted && !pending && !error ? (
          <EmptyState
            title="No order found"
            description="We could not match that order code and mobile number. Check both and try again, or contact our team for help."
          />
        ) : (
          <div className="rounded-[4px] border border-dashed border-line-strong p-8">
            <p className="font-display text-xl text-ink">Your order status appears here</p>
            <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-soft">
              Tracking updates come straight from our fulfilment system. If your order has been
              handed to a courier, the courier tracking link will appear with it.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
