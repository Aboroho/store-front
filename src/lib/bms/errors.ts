/**
 * Error model for the BMS integration.
 *
 * BMS error codes, HTTP statuses and validation details are preserved internally so
 * they can be logged and (when safe) surfaced to the shopper. No BMS payload,
 * header or credential ever reaches the browser through these objects.
 */

export type BmsErrorKind = 'config' | 'network' | 'timeout' | 'http' | 'parse' | 'unexpected';

export interface BmsErrorInit {
  kind: BmsErrorKind;
  operation: string;
  message: string;
  status?: number;
  code?: string;
  fieldErrors?: Record<string, string | string[]>;
  requestId?: string;
  retryable?: boolean;
  cause?: unknown;
}

export class BmsError extends Error {
  readonly kind: BmsErrorKind;
  readonly operation: string;
  readonly status?: number;
  readonly code?: string;
  readonly fieldErrors?: Record<string, string | string[]>;
  readonly requestId?: string;
  readonly retryable: boolean;

  constructor(init: BmsErrorInit) {
    super(init.message);
    this.name = 'BmsError';
    this.kind = init.kind;
    this.operation = init.operation;
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors;
    this.requestId = init.requestId;
    this.retryable = init.retryable ?? false;
    if (init.cause !== undefined) this.cause = init.cause;
  }
}

export class BmsConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BmsConfigurationError';
  }
}

export function isBmsError(error: unknown): error is BmsError {
  return error instanceof BmsError;
}

/** Errors that are safe to describe to a shopper, keyed by a stable public code. */
export type PublicErrorCode =
  | 'UNAVAILABLE'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'SESSION_EXPIRED'
  | 'CART_EXPIRED'
  | 'COD_DISABLED'
  | 'STOCK_UNAVAILABLE'
  | 'AUTH_REQUIRED'
  | 'UNKNOWN';

export interface PublicError {
  code: PublicErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
  retryable: boolean;
}

const GENERIC_MESSAGES: Record<PublicErrorCode, string> = {
  UNAVAILABLE:
    'We could not reach our store right now. Please check your connection and try again.',
  VALIDATION: 'Please review the highlighted details and try again.',
  NOT_FOUND: 'We could not find what you were looking for.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  CONFLICT: 'This request conflicted with an earlier attempt. Please refresh and try again.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  CART_EXPIRED: 'Your cart has expired. Please add your items again.',
  COD_DISABLED: 'Cash on delivery is temporarily unavailable. Please contact us to order.',
  STOCK_UNAVAILABLE:
    'Some items in your cart are no longer available in the quantity you selected. Please review your cart.',
  AUTH_REQUIRED: 'Please sign in to continue.',
  UNKNOWN: 'Something went wrong on our side. Please try again in a moment.',
};

export function publicErrorFrom(error: unknown, fallback: PublicErrorCode = 'UNKNOWN'): PublicError {
  if (!(error instanceof BmsError)) {
    return { code: fallback, message: GENERIC_MESSAGES[fallback], retryable: true };
  }

  const status = error.status;
  let code: PublicErrorCode = fallback;

  if (error.kind === 'network' || error.kind === 'timeout') {
    code = 'UNAVAILABLE';
  } else if (error.code === 'CART_TOKEN_REQUIRED') {
    code = 'CART_EXPIRED';
  } else if (error.code === 'UNAUTHENTICATED' || error.code === 'INVALID_CREDENTIALS') {
    code = 'SESSION_EXPIRED';
  } else if (error.code === 'RATE_LIMITED' || status === 429) {
    code = 'RATE_LIMITED';
  } else if (error.code === 'VALIDATION' || status === 422) {
    code = 'VALIDATION';
  } else if (error.code === 'CONFLICT' || status === 409) {
    code = 'CONFLICT';
  } else if (error.code === 'NOT_FOUND' || status === 404) {
    code = 'NOT_FOUND';
  } else if (status && status >= 500) {
    code = 'UNAVAILABLE';
  }

  const fieldErrors = error.fieldErrors
    ? Object.fromEntries(
        Object.entries(error.fieldErrors).map(([field, value]) => [
          field,
          Array.isArray(value) ? (value[0] ?? '') : value,
        ]),
      )
    : undefined;

  return {
    code,
    message: GENERIC_MESSAGES[code],
    fieldErrors: code === 'VALIDATION' ? fieldErrors : undefined,
    retryable: error.retryable || code === 'UNAVAILABLE' || code === 'RATE_LIMITED',
  };
}
