'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label, FieldError } from '@/components/ui/label';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import type { CustomerView } from '@/features/customer/types';

export function ProfileForm({ customer }: { customer: CustomerView }) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: customer.name,
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    altPhone: customer.altPhone ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setErrors({});
    try {
      await apiFetch('/api/account/profile', {
        method: 'PATCH',
        body: {
          name: values.name.trim(),
          ...(values.email.trim() ? { email: values.email.trim() } : {}),
          ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
          ...(values.altPhone.trim() ? { altPhone: values.altPhone.trim() } : {}),
        },
      });
      showToast('Profile updated');
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(caught.fieldErrors ?? {});
        setError(caught.message);
      } else {
        setError('We could not update your profile.');
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      {error ? (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="profile-name">Full name</Label>
          <Input
            id="profile-name"
            value={values.name}
            onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            autoComplete="name"
          />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="profile-email">Email</Label>
          <Input
            id="profile-email"
            type="email"
            value={values.email}
            onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))}
            autoComplete="email"
          />
          <FieldError>{errors.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="profile-phone">Mobile number</Label>
          <Input
            id="profile-phone"
            type="tel"
            value={values.phone}
            onChange={(event) => setValues((current) => ({ ...current, phone: event.target.value }))}
            autoComplete="tel"
          />
          <FieldError>{errors.phone}</FieldError>
        </div>
        <div>
          <Label htmlFor="profile-alt-phone">Alternative number</Label>
          <Input
            id="profile-alt-phone"
            type="tel"
            value={values.altPhone}
            onChange={(event) => setValues((current) => ({ ...current, altPhone: event.target.value }))}
          />
          <FieldError>{errors.altPhone}</FieldError>
        </div>
      </div>
      <Button type="submit" className="mt-5" disabled={pending}>
        {pending ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 10) {
      setError('Use at least 10 characters for the new password.');
      return;
    }
    if (newPassword !== confirm) {
      setError('New passwords do not match.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiFetch('/api/account/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      showToast('Password updated. Other devices have been signed out.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'We could not change the password.');
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      {error ? (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="current-password">Current password</Label>
          <Input
            id="current-password"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div>
          <Label htmlFor="change-new-password">New password</Label>
          <Input
            id="change-new-password"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div>
          <Label htmlFor="change-confirm-password">Confirm new password</Label>
          <Input
            id="change-confirm-password"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
          />
        </div>
      </div>
      <Button type="submit" variant="outline" className="mt-5" disabled={pending}>
        {pending ? 'Updating…' : 'Change password'}
      </Button>
    </form>
  );
}
