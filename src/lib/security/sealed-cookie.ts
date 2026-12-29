import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getServerEnv } from '@/lib/bms/env';

/**
 * Authenticated encryption for cookie payloads.
 *
 * Cart tokens, customer tokens and checkout idempotency keys are capability
 * secrets: they are stored in HttpOnly cookies and sealed with AES-256-GCM so that
 * a cookie value cannot be read or forged by client-side code or a third party.
 */

const VERSION = 'v1';

function key(): Buffer {
  // The session secret is already validated to be >= 32 characters by env parsing.
  return createHash('sha256').update(`tasnim.session.${getServerEnv().sessionSecret}`).digest();
}

export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), ciphertext.toString('base64url')].join('.');
}

export function unseal<T>(token: string | undefined | null): T | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== VERSION) return null;
  const [, ivPart, tagPart, cipherPart] = parts;
  if (!ivPart || !tagPart || !cipherPart) return null;

  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(ivPart, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(cipherPart, 'base64url')),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString('utf8')) as T;
  } catch {
    return null;
  }
}

/** Constant-time comparison for CSRF tokens and similar short values. */
export function safeEqual(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}
