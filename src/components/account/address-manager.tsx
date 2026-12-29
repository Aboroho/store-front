'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label, FieldError } from '@/components/ui/label';
import { Alert, EmptyState, Spinner } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import type { AddressView } from '@/features/customer/types';
import type { DistrictOption } from '@/features/checkout/locations';

interface AddressFormState {
  id?: string;
  label: string;
  addressLine: string;
  district: string;
  upazila: string;
  postCode: string;
  isDefault: boolean;
}

const EMPTY: AddressFormState = {
  label: '',
  addressLine: '',
  district: '',
  upazila: '',
  postCode: '',
  isDefault: false,
};

export function AddressManager({
  addresses,
  districts,
}: {
  addresses: AddressView[];
  districts: DistrictOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<AddressFormState | null>(null);
  const [upazilas, setUpazilas] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();

  const loadUpazilas = async (district: string) => {
    if (!district) {
      setUpazilas([]);
      return;
    }
    try {
      const data = await apiFetch<{ upazilas: string[] }>(
        `/api/locations?district=${encodeURIComponent(district)}`,
      );
      setUpazilas(data.upazilas ?? []);
    } catch {
      setUpazilas([]);
    }
  };

  const startEdit = (address: AddressView) => {
    setForm({
      id: address.id,
      label: address.label ?? '',
      addressLine: address.addressLine,
      district: address.district,
      upazila: address.upazila ?? '',
      postCode: address.postCode ?? '',
      isDefault: address.isDefault,
    });
    void loadUpazilas(address.district);
    setErrors({});
    setError(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setPending(true);
    setError(null);
    setErrors({});
    const payload = {
      addressLine: form.addressLine.trim(),
      district: form.district,
      ...(form.label.trim() ? { label: form.label.trim() } : {}),
      ...(form.upazila ? { upazila: form.upazila } : {}),
      ...(form.postCode.trim() ? { postCode: form.postCode.trim() } : {}),
      isDefault: form.isDefault,
    };
    try {
      if (form.id) {
        await apiFetch(`/api/account/addresses/${encodeURIComponent(form.id)}`, {
          method: 'PUT',
          body: payload,
        });
        showToast('Address updated');
      } else {
        await apiFetch('/api/account/addresses', { method: 'POST', body: payload });
        showToast('Address saved');
      }
      setForm(null);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(caught.fieldErrors ?? {});
        setError(caught.message);
      } else {
        setError('We could not save that address.');
      }
    } finally {
      setPending(false);
    }
  };

  const remove = async (id?: string) => {
    if (!id) return;
    try {
      await apiFetch(`/api/account/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' });
      showToast('Address removed');
      router.refresh();
    } catch (caught) {
      showToast(
        caught instanceof ApiClientError ? caught.message : 'We could not remove that address.',
        'error',
      );
    }
  };

  return (
    <div>
      {error ? (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      ) : null}

      {addresses.length === 0 && !form ? (
        <EmptyState
          title="No saved addresses yet"
          description="Save an address to make checkout faster next time."
          action={
            <Button onClick={() => setForm({ ...EMPTY })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add address
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {addresses.map((address) => (
            <li key={address.id} className="flex items-start justify-between gap-4 py-4">
              <div>
                <p className="text-[0.9375rem] text-ink">
                  {address.label ? <span className="font-medium">{address.label} · </span> : null}
                  {address.addressLine}
                </p>
                <p className="text-[0.8125rem] text-ink-soft">
                  {[address.upazila, address.district, address.postCode].filter(Boolean).join(', ')}
                </p>
                {address.isDefault ? (
                  <span className="mt-1 inline-block text-[0.6875rem] uppercase tracking-[0.12em] text-primary">
                    Default
                  </span>
                ) : null}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(address)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-muted hover:text-primary"
                  aria-label={`Edit ${address.label ?? 'address'}`}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(address.id)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-muted hover:text-danger"
                  aria-label={`Delete ${address.label ?? 'address'}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form ? (
        <form onSubmit={submit} noValidate className="mt-6 rounded-[4px] border border-line bg-surface p-5">
          <h2 className="font-display text-xl text-ink">{form.id ? 'Edit address' : 'New address'}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="address-label">Label (optional)</Label>
              <Input
                id="address-label"
                value={form.label}
                onChange={(event) => setForm({ ...form, label: event.target.value })}
                placeholder="Home, Office…"
              />
            </div>
            <div>
              <Label htmlFor="address-postcode">Post code (optional)</Label>
              <Input
                id="address-postcode"
                value={form.postCode}
                onChange={(event) => setForm({ ...form, postCode: event.target.value })}
                inputMode="numeric"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="address-line">Address</Label>
              <Input
                id="address-line"
                value={form.addressLine}
                onChange={(event) => setForm({ ...form, addressLine: event.target.value })}
                autoComplete="street-address"
              />
              <FieldError>{errors.addressLine}</FieldError>
            </div>
            <div>
              <Label htmlFor="address-district">District</Label>
              <Select
                id="address-district"
                value={form.district}
                onChange={(event) => {
                  const district = event.target.value;
                  setForm({ ...form, district, upazila: '' });
                  void loadUpazilas(district);
                }}
              >
                <option value="">Select district</option>
                {districts.map((district) => (
                  <option key={district.name} value={district.name}>
                    {district.name}
                  </option>
                ))}
              </Select>
              <FieldError>{errors.district}</FieldError>
            </div>
            <div>
              <Label htmlFor="address-upazila">Upazila (optional)</Label>
              <Select
                id="address-upazila"
                value={form.upazila}
                onChange={(event) => setForm({ ...form, upazila: event.target.value })}
                disabled={upazilas.length === 0}
              >
                <option value="">Not specified</option>
                {upazilas.map((upazila) => (
                  <option key={upazila} value={upazila}>
                    {upazila}
                  </option>
                ))}
              </Select>
            </div>
            <label className="flex items-center gap-2 text-[0.875rem] text-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              Use as my default address
            </label>
          </div>

          <div className="mt-5 flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Spinner /> Saving…
                </>
              ) : (
                'Save address'
              )}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setForm(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : addresses.length > 0 ? (
        <Button variant="outline" className="mt-5" onClick={() => setForm({ ...EMPTY })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add another address
        </Button>
      ) : null}
    </div>
  );
}
