import type { PublicErrorCode } from '@/lib/bms/errors';

/**
 * A deliberate, shopper-safe error raised by storefront business logic
 * (for example "cash on delivery is disabled in BMS").
 */
export class PublicApiError extends Error {
  readonly code: PublicErrorCode;
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    code: PublicErrorCode,
    message: string,
    options: { status?: number; fieldErrors?: Record<string, string> } = {},
  ) {
    super(message);
    this.name = 'PublicApiError';
    this.code = code;
    this.status = options.status ?? STATUS_BY_CODE[code];
    this.fieldErrors = options.fieldErrors;
  }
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

export function isPublicApiError(error: unknown): error is PublicApiError {
  return error instanceof PublicApiError;
}
