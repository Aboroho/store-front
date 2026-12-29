import 'server-only';
import { cookies } from 'next/headers';
import { seal, unseal } from '@/lib/security/sealed-cookie';
import { COOKIE_NAMES, defaultCookieOptions } from './cookies';

/**
 * Guest wishlist capability token storage.
 *
 * Signed-in customers use their customer session instead, so the guest token is
 * only kept while the shopper is anonymous. It is merged into the account wishlist
 * on login and then discarded.
 */

const TTL_SECONDS = 60 * 60 * 24 * 180;

interface StoredWishlist {
  guestToken: string;
  createdAt: number;
}

export async function saveGuestWishlistToken(guestToken: string): Promise<void> {
  const bag = await cookies();
  const stored: StoredWishlist = { guestToken, createdAt: Date.now() };
  bag.set(COOKIE_NAMES.wishlist, seal(stored), defaultCookieOptions({ maxAge: TTL_SECONDS }));
}

export async function getGuestWishlistToken(): Promise<string | undefined> {
  const bag = await cookies();
  return unseal<StoredWishlist>(bag.get(COOKIE_NAMES.wishlist)?.value)?.guestToken ?? undefined;
}

export async function clearGuestWishlistToken(): Promise<void> {
  const bag = await cookies();
  bag.set(COOKIE_NAMES.wishlist, '', { ...defaultCookieOptions({ maxAge: 0 }), path: '/' });
}
