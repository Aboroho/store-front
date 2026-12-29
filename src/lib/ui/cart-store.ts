'use client';

import { create } from 'zustand';

/**
 * Lightweight UI store. The cart *content* always comes from the server (BMS is the
 * source of truth); this store only keeps the optimistic header badge count and the
 * transient "adding" flag so the interface feels instant.
 */

interface CartUiState {
  count: number;
  pending: boolean;
  setCount: (count: number) => void;
  increment: (by: number) => void;
  setPending: (pending: boolean) => void;
}

export const useCartUi = create<CartUiState>((set) => ({
  count: 0,
  pending: false,
  setCount: (count) => set({ count: Math.max(0, count) }),
  increment: (by) => set((state) => ({ count: Math.max(0, state.count + by) })),
  setPending: (pending) => set({ pending }),
}));
