import 'server-only';
import { addWishlistItem, getWishlist, getProduct, removeWishlistItem } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import { mapWishlist, mapProductCard } from '@/lib/bms/mappers';
import type { WishlistItemView } from './types';
import { getCustomerToken } from '@/lib/session/customer';
import {
  clearGuestWishlistToken,
  getGuestWishlistToken,
  saveGuestWishlistToken,
} from '@/lib/session/wishlist';

/**
 * Wishlist service.
 *
 * Guests use a BMS wishlist capability token kept in a sealed HttpOnly cookie;
 * signed-in customers use their customer session. Product details are only fetched to
 * fill in presentation gaps when BMS does not return a title/image for a saved item.
 */

async function credentials() {
  const customerToken = await getCustomerToken();
  if (customerToken) return { customerToken };
  const guestToken = await getGuestWishlistToken();
  return guestToken ? { wishlistToken: guestToken } : {};
}

export async function getWishlistItems(): Promise<WishlistItemView[]> {
  const creds = await credentials();
  if (!creds.customerToken && !creds.wishlistToken) return [];
  try {
    const response = await getWishlist(creds);
    if (response.guestToken && !creds.customerToken) {
      await saveGuestWishlistToken(response.guestToken);
    }
    const items = mapWishlist(response);
    return await enrichWishlist(items);
  } catch (error) {
    if (isBmsError(error) && (error.status === 401 || error.status === 404)) return [];
    throw error;
  }
}

async function enrichWishlist(items: WishlistItemView[]): Promise<WishlistItemView[]> {
  const needsDetail = items.filter((item) => !item.slug || !item.imageUrl || !item.title);
  if (needsDetail.length === 0) return items;

  const details = new Map(
    await Promise.all(
      needsDetail.slice(0, 20).map(async (item) => {
        try {
          const response = await getProduct(item.productId);
          return [item.productId, mapProductCard({
            id: response.product.id,
            title: response.product.title,
            slug: response.product.slug,
            category: response.product.category ?? undefined,
            brand: response.product.brand ?? undefined,
            featured: response.product.featured ?? undefined,
            imageUrl: response.product.imageUrl ?? undefined,
            priceFrom: undefined,
            inStock: response.product.variants.some((variant) => variant.inStock),
            variants: response.product.variants,
          })] as const;
        } catch {
          return [item.productId, null] as const;
        }
      }),
    ),
  );

  return items.map((item) => {
    const detail = details.get(item.productId);
    if (!detail) return item;
    return {
      ...item,
      title: item.title || detail.title,
      slug: item.slug ?? detail.slug,
      imageUrl: item.imageUrl ?? detail.imageUrl,
      priceFrom: item.priceFrom ?? detail.priceFrom,
      inStock: item.inStock ?? detail.inStock,
    };
  });
}

export async function getWishlistProductIds(): Promise<string[]> {
  try {
    const items = await getWishlistItems();
    return items.map((item) => item.productId);
  } catch {
    return [];
  }
}

export async function toggleWishlist(productId: string, action: 'add' | 'remove') {
  const creds = await credentials();
  if (action === 'add') {
    const response = await addWishlistItem(creds, productId);
    if (response.guestToken && !creds.customerToken) {
      await saveGuestWishlistToken(response.guestToken);
    }
    return mapWishlist(response);
  }
  const response = await removeWishlistItem(creds, productId);
  return mapWishlist(response);
}

export async function discardGuestWishlist(): Promise<void> {
  await clearGuestWishlistToken();
}
