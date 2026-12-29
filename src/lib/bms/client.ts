import 'server-only';
import { z } from 'zod';
import { getServerEnv } from './env';
import { BmsConfigurationError, BmsError } from './errors';
import type { CacheSetting } from './cache';
import { NO_STORE } from './cache';

/**
 * The one and only HTTP client for the BMS Ecommerce API.
 *
 * Responsibilities:
 *  - authenticate with the site API key (server-only, never leaves this process)
 *  - attach capability headers (cart / customer / wishlist tokens, idempotency key)
 *  - enforce timeouts and map failures to `BmsError`
 *  - parse the `{ ok, data }` / `{ ok, error }` envelope with a Zod schema
 *  - emit one structured log line per request (no secrets, no PII, no query strings)
 *
 * No other module in the application is allowed to call BMS directly.
 */

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface CapabilityTokens {
  cartToken?: string;
  customerToken?: string;
  wishlistToken?: string;
}

export interface BmsRequestOptions<S extends z.ZodTypeAny> {
  /** Stable operation label used for logging and error reporting, e.g. `catalog.products.list`. */
  operation: string;
  method: HttpMethod;
  path: string;
  schema: S;
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  tokens?: CapabilityTokens;
  idempotencyKey?: string;
  ifNoneMatch?: string;
  /** Extra headers for explicitly scoped operations (e.g. the publishable tracking key). */
  extraHeaders?: Record<string, string>;
  cache?: CacheSetting;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Retry a safe (idempotent) request once on network/5xx failures. */
  retryOnNetworkError?: boolean;
}

export interface BmsResponse<T> {
  data: T;
  status: number;
  etag?: string;
  notModified: boolean;
}

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const RETRYABLE_METHODS = new Set<HttpMethod>(['GET']);

function buildUrl(
  baseUrl: string,
  path: string,
  query?: BmsRequestOptions<z.ZodTypeAny>['query'],
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (normalizedPath.includes('/api/ecommerce/v1/api/ecommerce/v1')) {
    throw new BmsConfigurationError('The BMS request path duplicates the API version segment.');
  }
  const url = new URL(`${baseUrl}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function requestId(): string {
  try {
    return globalThis.crypto.randomUUID();
  } catch {
    return `req_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

interface LogFields {
  requestId: string;
  operation: string;
  method: HttpMethod;
  route: string;
  status: number | 'network-error' | 'timeout';
  durationMs: number;
  code?: string;
}

function logRequest(fields: LogFields): void {
  // Never log query strings, bodies, headers, tokens or customer data.
  const line = JSON.stringify({ level: fields.code ? 'warn' : 'info', scope: 'bms', ...fields });
  if (fields.code && fields.status !== 404) {
    console.warn(line);
  } else {
    console.info(line);
  }
}

function parseErrorBody(
  payload: unknown,
  operation: string,
  status: number,
  requestIdValue: string,
): BmsError {
  const envelope = z
    .object({
      error: z
        .object({
          code: z.string(),
          message: z.string(),
          fieldErrors: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
        })
        .loose(),
    })
    .safeParse(payload);

  if (envelope.success) {
    return new BmsError({
      kind: 'http',
      operation,
      status,
      code: envelope.data.error.code,
      message: envelope.data.error.message,
      fieldErrors: envelope.data.error.fieldErrors,
      requestId: requestIdValue,
      retryable: status === 429 || status >= 500,
    });
  }

  return new BmsError({
    kind: 'http',
    operation,
    status,
    code: status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR',
    message: `BMS responded with HTTP ${status}`,
    requestId: requestIdValue,
    retryable: status === 429 || status >= 500,
  });
}

async function readJson(response: Response, requestIdValue: string, operation: string) {
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new BmsError({
      kind: 'parse',
      operation,
      status: response.status,
      message: 'BMS response exceeded the safe size limit.',
      requestId: requestIdValue,
    });
  }
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new BmsError({
      kind: 'parse',
      operation,
      status: response.status,
      message: 'BMS returned a malformed JSON response.',
      requestId: requestIdValue,
    });
  }
}

export async function bmsRequest<S extends z.ZodTypeAny>(
  options: BmsRequestOptions<S>,
): Promise<BmsResponse<z.output<S>>> {
  const env = getServerEnv();
  const url = buildUrl(env.bmsBaseUrl, options.path, options.query);
  const cache: CacheSetting = options.cache ?? NO_STORE;
  const timeoutMs = options.timeoutMs ?? env.bmsTimeoutMs;
  const attempts = options.retryOnNetworkError || RETRYABLE_METHODS.has(options.method) ? 2 : 1;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${env.bmsApiKey}`,
    Accept: 'application/json',
    'User-Agent': 'TasnimStorefront/1.0 (+Next.js)',
  };

  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.tokens?.cartToken) headers['X-Ecommerce-Cart-Token'] = options.tokens.cartToken;
  if (options.tokens?.customerToken)
    headers['X-Ecommerce-Customer-Token'] = options.tokens.customerToken;
  if (options.tokens?.wishlistToken)
    headers['X-Ecommerce-Wishlist-Token'] = options.tokens.wishlistToken;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  if (options.ifNoneMatch) headers['If-None-Match'] = options.ifNoneMatch;
  if (options.extraHeaders) Object.assign(headers, options.extraHeaders);

  const routeForLogs = new URL(url).pathname;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const id = requestId();
    headers['X-Request-Id'] = id;
    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([controller.signal, options.signal])
      : controller.signal;

    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal,
        redirect: 'manual',
        cache: 'noStore' in cache ? 'no-store' : undefined,
        next:
          'revalidate' in cache
            ? { revalidate: cache.revalidate, tags: cache.tags }
            : undefined,
      });
    } catch (cause) {
      const durationMs = Date.now() - startedAt;
      const timedOut =
        controller.signal.aborted ||
        (cause instanceof Error && /timeout|abort/i.test(cause.message));
      logRequest({
        requestId: id,
        operation: options.operation,
        method: options.method,
        route: routeForLogs,
        status: timedOut ? 'timeout' : 'network-error',
        durationMs,
        code: timedOut ? 'TIMEOUT' : 'NETWORK',
      });
      if (attempt < attempts) continue;
      throw new BmsError({
        kind: timedOut ? 'timeout' : 'network',
        operation: options.operation,
        message: timedOut ? 'BMS request timed out.' : 'Could not reach BMS.',
        requestId: id,
        retryable: true,
        cause,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (response.status === 304) {
      logRequest({
        requestId: id,
        operation: options.operation,
        method: options.method,
        route: routeForLogs,
        status: 304,
        durationMs: Date.now() - startedAt,
      });
      return {
        // Callers that use ETags must handle `notModified` before reading `data`.
        data: undefined as unknown as z.output<S>,
        status: 304,
        notModified: true,
        etag: response.headers.get('etag') ?? options.ifNoneMatch,
      };
    }

    const payload = await readJson(response, id, options.operation);
    const durationMs = Date.now() - startedAt;

    if (!response.ok) {
      const error = parseErrorBody(payload, options.operation, response.status, id);
      logRequest({
        requestId: id,
        operation: options.operation,
        method: options.method,
        route: routeForLogs,
        status: response.status,
        durationMs,
        code: error.code,
      });
      if (attempt < attempts && error.retryable) continue;
      throw error;
    }

    const envelope = z.object({ ok: z.boolean(), data: z.unknown() }).safeParse(payload);
    if (!envelope.success || envelope.data.ok !== true) {
      logRequest({
        requestId: id,
        operation: options.operation,
        method: options.method,
        route: routeForLogs,
        status: response.status,
        durationMs,
        code: 'ENVELOPE',
      });
      throw new BmsError({
        kind: 'parse',
        operation: options.operation,
        status: response.status,
        code: 'ENVELOPE',
        message: 'BMS response did not contain a success envelope.',
        requestId: id,
      });
    }

    const parsed = options.schema.safeParse(envelope.data.data);
    if (!parsed.success) {
      logRequest({
        requestId: id,
        operation: options.operation,
        method: options.method,
        route: routeForLogs,
        status: response.status,
        durationMs,
        code: 'CONTRACT_MISMATCH',
      });
      if (env.nodeEnv !== 'production') {
        console.warn(
          JSON.stringify({
            level: 'warn',
            scope: 'bms',
            event: 'contract-mismatch',
            operation: options.operation,
            issues: parsed.error.issues.map((issue) => ({
              path: issue.path.join('.'),
              code: issue.code,
            })),
          }),
        );
      }
      throw new BmsError({
        kind: 'parse',
        operation: options.operation,
        status: response.status,
        code: 'CONTRACT_MISMATCH',
        message: `BMS response for ${options.operation} did not match the expected contract.`,
        requestId: id,
      });
    }

    logRequest({
      requestId: id,
      operation: options.operation,
      method: options.method,
      route: routeForLogs,
      status: response.status,
      durationMs,
    });

    return {
      data: parsed.data as z.output<S>,
      status: response.status,
      notModified: false,
      etag: response.headers.get('etag') ?? undefined,
    };
  }

  throw new BmsError({
    kind: 'unexpected',
    operation: options.operation,
    message: 'BMS request exhausted its retry budget.',
    retryable: true,
  });
}

/** Convenience wrapper for reads where only the payload matters. */
export async function bmsData<S extends z.ZodTypeAny>(
  options: BmsRequestOptions<S>,
): Promise<z.output<S>> {
  const response = await bmsRequest(options);
  return response.data;
}
