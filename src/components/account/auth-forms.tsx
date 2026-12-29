'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label, FieldError, FieldHint } from '@/components/ui/label';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { useAnalytics } from '@/components/analytics/analytics-provider';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { normalizeBdPhone } from '@/features/checkout/schema';

function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/account';
  return value;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();
  const { track } = useAnalytics();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await apiFetch('/api/account/login', { method: 'POST', body: { login, password } });
      track('Login', { path: '/account/login' });
      showToast('Welcome back');
      router.replace(next);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.code === 'SESSION_EXPIRED'
            ? 'That email/phone and password combination did not match. Please try again.'
            : caught.message
          : 'We could not sign you in just now.',
      );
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

      <div>
        <Label htmlFor="login">Email or mobile number</Label>
        <Input
          id="login"
          value={login}
          onChange={(event) => setLogin(event.target.value)}
          autoComplete="username"
          inputMode="email"
          required
        />
      </div>
      <div className="mt-3">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
        />
      </div>

      <div className="mt-2 text-right">
        <Link
          href="/account/forgot-password"
          className="text-[0.8125rem] text-primary underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <Button type="submit" block size="lg" className="mt-5" disabled={pending || !login || !password}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>

      <p className="mt-4 text-center text-[0.8125rem] text-ink-soft">
        New to Tasnim?{' '}
        <Link
          href={`/account/register?next=${encodeURIComponent(next)}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [values, setValues] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();
  const { track } = useAnalytics();

  const update = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (values.name.trim().length < 2) nextErrors.name = 'Enter your full name.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) nextErrors.email = 'Enter a valid email.';
    if (!normalizeBdPhone(values.phone)) nextErrors.phone = 'Enter a valid Bangladeshi mobile number.';
    if (values.password.length < 10) nextErrors.password = 'Use at least 10 characters.';
    if (values.password !== values.confirm) nextErrors.confirm = 'Passwords do not match.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    setError(null);
    try {
      await apiFetch('/api/account/register', {
        method: 'POST',
        body: {
          name: values.name.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          password: values.password,
        },
      });
      track('CompleteRegistration', { path: '/account/register' });
      showToast('Your account is ready');
      router.replace(next);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(caught.fieldErrors ?? {});
        setError(caught.message);
      } else {
        setError('We could not create your account just now.');
      }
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

      <div>
        <Label htmlFor="name">Full name</Label>
        <Input id="name" value={values.name} onChange={update('name')} autoComplete="name" />
        <FieldError>{errors.name}</FieldError>
      </div>
      <div className="mt-3">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={values.email} onChange={update('email')} autoComplete="email" />
        <FieldError>{errors.email}</FieldError>
      </div>
      <div className="mt-3">
        <Label htmlFor="phone">Mobile number</Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          value={values.phone}
          onChange={update('phone')}
          autoComplete="tel"
          placeholder="01XXXXXXXXX"
        />
        <FieldError>{errors.phone}</FieldError>
      </div>
      <div className="mt-3">
        <Label htmlFor="new-password">Password</Label>
        <Input
          id="new-password"
          type="password"
          value={values.password}
          onChange={update('password')}
          autoComplete="new-password"
        />
        <FieldHint>At least 10 characters.</FieldHint>
        <FieldError>{errors.password}</FieldError>
      </div>
      <div className="mt-3">
        <Label htmlFor="confirm-password">Confirm password</Label>
        <Input
          id="confirm-password"
          type="password"
          value={values.confirm}
          onChange={update('confirm')}
          autoComplete="new-password"
        />
        <FieldError>{errors.confirm}</FieldError>
      </div>

      <Button type="submit" block size="lg" className="mt-5" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </Button>

      <p className="mt-4 text-center text-[0.8125rem] text-ink-soft">
        Already have an account?{' '}
        <Link
          href={`/account/login?next=${encodeURIComponent(next)}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const data = await apiFetch<{ message?: string }>('/api/account/password-reset/request', {
        method: 'POST',
        body: { email },
      });
      setMessage(
        data.message ?? 'If that email is registered, a reset link has been sent.',
      );
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : 'We could not send that request.',
      );
    } finally {
      setPending(false);
    }
  };

  if (message) {
    return (
      <div>
        <Alert tone="success" title="Check your email">
          {message}
        </Alert>
        <p className="mt-4 text-[0.8125rem] text-ink-soft">
          Didn&rsquo;t receive anything? Check spam, or contact our team and we will help.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      {error ? (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      ) : null}
      <Label htmlFor="reset-email">Email</Label>
      <Input
        id="reset-email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="email"
        required
      />
      <Button type="submit" block className="mt-5" disabled={pending || !email}>
        {pending ? 'Sending…' : 'Send reset link'}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 10) {
      setError('Use at least 10 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiFetch('/api/account/password-reset/confirm', {
        method: 'POST',
        body: { token, password },
      });
      showToast('Password updated — please sign in.');
      router.replace('/account/login');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'We could not reset the password.');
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
      <Label htmlFor="new-password-reset">New password</Label>
      <Input
        id="new-password-reset"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
      />
      <div className="mt-3">
        <Label htmlFor="confirm-password-reset">Confirm new password</Label>
        <Input
          id="confirm-password-reset"
          type="password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          autoComplete="new-password"
        />
      </div>
      <Button type="submit" block className="mt-5" disabled={pending}>
        {pending ? 'Updating…' : 'Update password'}
      </Button>
    </form>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await apiFetch('/api/account/logout', { method: 'POST' });
        } finally {
          router.replace('/');
          router.refresh();
        }
      }}
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </Button>
  );
}
