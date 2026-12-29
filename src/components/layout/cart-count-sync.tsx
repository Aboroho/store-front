'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useCartUi } from '@/lib/ui/cart-store';

/**
 * Hydrates the header cart badge from the non-sensitive count cookie and keeps it in
 * sync with cart mutations across the app without an extra BMS request per page.
 */
export function CartCountSync() {
  const setCount = useCartUi((state) => state.setCount);
  const pathname = usePathname();

  useEffect(() => {
    const read = () => {
      const match = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('tasnim_cart_count='));
      const value = match ? Number(decodeURIComponent(match.split('=')[1] ?? '0')) : 0;
      setCount(Number.isFinite(value) ? value : 0);
    };

    read();
    window.addEventListener('tasnim:cart-updated', read);
    return () => window.removeEventListener('tasnim:cart-updated', read);
  }, [pathname, setCount]);

  return null;
}

export function dispatchCartUpdated(count: number): void {
  document.cookie = `tasnim_cart_count=${count}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
  window.dispatchEvent(new Event('tasnim:cart-updated'));
  useCartUi.getState().setCount(count);
}
