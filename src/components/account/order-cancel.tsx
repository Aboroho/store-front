'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label, FieldError } from '@/components/ui/label';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiClientError } from '@/lib/api/client';

/**
 * Cancellation goes through BMS order transitions; the storefront never edits the
 * order status locally. BMS may reject the request once the order has shipped.
 */
export function OrderCancel({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Request cancellation
      </Button>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const data = await apiFetch<{ message?: string }>('/api/account/orders/cancel', {
        method: 'POST',
        body: { orderId, reason },
      });
      showToast(data.message ?? 'Cancellation requested');
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : 'We could not send your cancellation request.',
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-3 rounded-[4px] border border-line bg-surface p-4">
      {error ? (
        <Alert tone="danger" className="mb-3">
          {error}
        </Alert>
      ) : null}
      <Label htmlFor="cancel-reason">Why would you like to cancel?</Label>
      <Input
        id="cancel-reason"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Ordered by mistake"
      />
      <FieldError>{reason.length > 0 && reason.length < 5 ? 'Please add a little more detail.' : undefined}</FieldError>
      <div className="mt-3 flex gap-2">
        <Button type="submit" size="sm" disabled={pending || reason.trim().length < 5}>
          {pending ? 'Sending…' : 'Send request'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Keep order
        </Button>
      </div>
    </form>
  );
}
