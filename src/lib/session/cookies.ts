import 'server-only';
import { cookies } from 'next/headers';
import { getServerEnv } from '@/lib/bms/env';

/** Cookie names are namespaced and never contain capability values in the name. */
export const COOKIE_NAMES = {
  customer: 'tasnim_session',
  cart: 'tasnim_cart',
  cartMeta: 'tasnim_cart_meta',
  wishlist: 'tasnim_wishlist',
  checkout: 'tasnim_checkout',
  lastOrder: 'tasnim_last_order',
  consent: 'tasnim_consent',
  csrf: 'tasnim_csrf',
  cartCount: 'tasnim_cart_count',
} as const;

export interface CookieOptions {
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  sameSite?: 'lax' | 'strict' | 'none';
}

/** Cookie bag returned by `cookies()`. Typed loosely to stay framework-agnostic. */
export type CookieBag = Awaited<ReturnType<typeof cookies>>;

function secure(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function defaultCookieOptions(options: CookieOptions = {}): CookieOptions & { secure: boolean } {
  return {
    httpOnly: options.httpOnly ?? true,
    sameSite: options.sameSite ?? 'lax',
    path: options.path ?? '/',
    secure: secure(),
    ...(options.maxAge !== undefined ? { maxAge: options.maxAge } : {}),
  };
}

export async function readCookie(name: string): Promise<string | undefined> {
  const bag = await cookies();
  return bag.get(name)?.value;
}

export async function writeCookie(
  name: string,
  value: string,
  options: CookieOptions = {},
): Promise<void> {
  const bag = await cookies();
  bag.set(name, value, defaultCookieOptions(options));
}

export async function deleteCookie(name: string): Promise<void> {
  const bag = await cookies();
  bag.set(name, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
}

/** Absolute site origin used for origin checks and canonical URLs. */
export function siteOrigin(): string {
  return getServerEnv().siteUrl;
}
