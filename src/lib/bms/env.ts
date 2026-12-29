import 'server-only';
import { z } from 'zod';
import { BmsConfigurationError } from './errors';
import { getSiteUrl, SiteUrlError } from '@/lib/site-url';

/**
 * Server-only environment validation.
 *
 * Nothing in this module may be imported by a client component. `server-only`
 * enforces that at build time.
 */

const rawEnvSchema = z.object({
  BMS_API_BASE_URL: z
    .string()
    .min(1, 'BMS_API_BASE_URL is required')
    .refine((value) => /^https?:\/\//.test(value), 'BMS_API_BASE_URL must be an absolute URL'),
  BMS_API_KEY: z
    .string()
    .min(8, 'BMS_API_KEY is required')
    .refine((value) => /^ec_(live|test)_/.test(value), 'BMS_API_KEY must be an ec_live_/ec_test_ key'),
  BMS_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(12_000),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET must be at least 32 characters')
    .optional(),
  /** Deprecated: `SITE_URL` is the runtime source of truth (see src/lib/site-url.ts). */
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  BMS_TRACKING_PUBLIC_KEY: z.string().optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export interface ServerEnv {
  bmsBaseUrl: string;
  bmsApiKey: string;
  bmsTimeoutMs: number;
  sessionSecret: string;
  siteUrl: string;
  /** Optional publishable browser tracking key (`ec_track_...`). Never the private key. */
  bmsTrackingPublicKey?: string;
  nodeEnv: 'development' | 'test' | 'production';
}

const API_VERSION_PATH = '/api/ecommerce/v1';

/**
 * Normalize the configured base URL:
 *  - trim whitespace and trailing slashes
 *  - collapse duplicated slashes in the path
 *  - refuse a base URL that already repeats the API version path
 */
export function normalizeBmsBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new BmsConfigurationError('BMS_API_BASE_URL must be an absolute http(s) URL.');
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new BmsConfigurationError('BMS_API_BASE_URL is not a valid URL.');
  }

  let path = url.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  if (path.length > 1 && path.toLowerCase().endsWith('/api/ecommerce')) {
    path = `${path}/v1`;
  }
  if (path === '') path = API_VERSION_PATH;

  const versionOccurrences = path.split(API_VERSION_PATH.toLowerCase()).length - 1;
  if (versionOccurrences > 1) {
    throw new BmsConfigurationError(
      'BMS_API_BASE_URL repeats the /api/ecommerce/v1 path. Configure the base URL once.',
    );
  }
  if (versionOccurrences === 0) {
    // Tolerate a deployment that supplies only the origin; the version path is
    // appended exactly once.
    path = `${path === '/' ? '' : path}${API_VERSION_PATH}`;
  }

  url.pathname = path;
  url.search = '';
  url.hash = '';
  return url.toString().replace(/\/$/, '');
}

let cached: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = rawEnvSchema.safeParse({
    BMS_API_BASE_URL: process.env.BMS_API_BASE_URL,
    BMS_API_KEY: process.env.BMS_API_KEY,
    BMS_TIMEOUT_MS: process.env.BMS_TIMEOUT_MS,
    SESSION_SECRET: process.env.SESSION_SECRET,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    BMS_TRACKING_PUBLIC_KEY: process.env.BMS_TRACKING_PUBLIC_KEY,
    NODE_ENV: process.env.NODE_ENV,
  });

  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.') || 'env').join(', ');
    throw new BmsConfigurationError(`Invalid server configuration: ${fields}`);
  }

  const value = parsed.data;
  const secret = value.SESSION_SECRET;
  if (!secret) {
    throw new BmsConfigurationError(
      'SESSION_SECRET is required (at least 32 characters) to seal session cookies.',
    );
  }

  // Runtime-resolved, validated canonical origin (never a build-time constant).
  // A missing/invalid origin is reported through the same configuration error the
  // health endpoint already maps to a 503 `misconfigured` response.
  let siteUrl: string;
  try {
    siteUrl = getSiteUrl();
  } catch (error) {
    if (error instanceof SiteUrlError) {
      throw new BmsConfigurationError(error.message);
    }
    throw error;
  }

  cached = {
    bmsBaseUrl: normalizeBmsBaseUrl(value.BMS_API_BASE_URL),
    bmsApiKey: value.BMS_API_KEY,
    bmsTimeoutMs: value.BMS_TIMEOUT_MS,
    sessionSecret: secret,
    siteUrl,
    bmsTrackingPublicKey: value.BMS_TRACKING_PUBLIC_KEY?.trim() || undefined,
    nodeEnv: value.NODE_ENV,
  };
  return cached;
}

/** Test/lint helper: never used at runtime outside unit tests. */
export function __resetServerEnvForTests(): void {
  cached = null;
}

export function describeServerConfig(): string {
  const env = getServerEnv();
  return `BMS base ${env.bmsBaseUrl} · site ${env.siteUrl} · env ${env.nodeEnv}`;
}
