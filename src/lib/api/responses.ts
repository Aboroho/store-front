import { NextResponse } from 'next/server';
import { isBmsError, publicErrorFrom, type PublicErrorCode } from '@/lib/bms/errors';
import { isPublicApiError } from './public-error';

/** Standard success envelope for storefront route handlers. */
export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = {
  ok: false;
  error: { code: string; message: string; fieldErrors?: Record<string, string>; retryable?: boolean };
};

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
} as const;

export function apiOk<T>(data: T, init?: { status?: number; headers?: HeadersInit }): NextResponse {
  return NextResponse.json<ApiSuccess<T>>(
    { ok: true, data },
    {
      status: init?.status ?? 200,
      headers: { ...NO_STORE_HEADERS, ...(init?.headers ?? {}) },
    },
  );
}

export function apiFail(
  status: number,
  code: string,
  message: string,
  options: { fieldErrors?: Record<string, string>; retryable?: boolean; headers?: HeadersInit } = {},
): NextResponse {
  const body: ApiFailure = {
    ok: false,
    error: { code, message, fieldErrors: options.fieldErrors, retryable: options.retryable },
  };
  return NextResponse.json(body, {
    status,
    headers: { ...NO_STORE_HEADERS, ...(options.headers ?? {}) },
  });
}

const STATUS_BY_CODE: Record<PublicErrorCode, number> = {
  UNAVAILABLE: 503,
  VALIDATION: 422,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  CONFLICT: 409,
  SESSION_EXPIRED: 401,
  CART_EXPIRED: 409,
  COD_DISABLED: 503,
  STOCK_UNAVAILABLE: 409,
  AUTH_REQUIRED: 401,
  UNKNOWN: 500,
};

/**
 * Maps an internal error to a safe public response. BMS error payloads, stack
 * traces and credentials never cross this boundary.
 */
export function apiError(error: unknown, fallback: PublicErrorCode = 'UNKNOWN'): NextResponse {
  if (isPublicApiError(error)) {
    return apiFail(error.status, error.code, error.message, { fieldErrors: error.fieldErrors });
  }

  if (isBmsError(error) && error.kind === 'parse') {
    console.error(
      JSON.stringify({
        level: 'error',
        scope: 'api',
        code: 'BMS_CONTRACT_MISMATCH',
        operation: error.operation,
        requestId: error.requestId,
      }),
    );
  }

  const publicError = publicErrorFrom(error, fallback);
  return apiFail(STATUS_BY_CODE[publicError.code], publicError.code, publicError.message, {
    fieldErrors: publicError.fieldErrors,
    retryable: publicError.retryable,
  });
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204, headers: NO_STORE_HEADERS });
}
