'use client';

/**
 * Browser-side helper for calling *our own* Next.js route handlers.
 *
 * It never talks to BMS, never sees the BMS API key and automatically attaches the
 * CSRF double-submit token that our route handlers require.
 */

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;
  readonly retryable: boolean;

  constructor(init: {
    code: string;
    message: string;
    status: number;
    fieldErrors?: Record<string, string>;
    retryable?: boolean;
  }) {
    super(init.message);
    this.name = 'ApiClientError';
    this.code = init.code;
    this.status = init.status;
    this.fieldErrors = init.fieldErrors;
    this.retryable = init.retryable ?? false;
  }
}

function readCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('tasnim_csrf='));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : '';
}

export interface ApiFetchOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers ?? {}),
  };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['x-csrf-token'] = readCsrfToken();
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: 'same-origin',
      signal: options.signal,
      cache: 'no-store',
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiClientError({
      code: 'UNAVAILABLE',
      message: 'We could not reach the store. Please check your connection and try again.',
      status: 0,
      retryable: true,
    });
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const envelope = payload as
    | { ok: true; data: T }
    | { ok: false; error: { code: string; message: string; fieldErrors?: Record<string, string>; retryable?: boolean } }
    | null;

  if (response.ok && envelope && envelope.ok) return envelope.data;

  if (envelope && envelope.ok === false) {
    throw new ApiClientError({
      code: envelope.error.code,
      message: envelope.error.message,
      status: response.status,
      fieldErrors: envelope.error.fieldErrors,
      retryable: envelope.error.retryable,
    });
  }

  throw new ApiClientError({
    code: 'UNKNOWN',
    message: 'Something went wrong. Please try again in a moment.',
    status: response.status,
  });
}
