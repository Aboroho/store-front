'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { cn } from '@/lib/utils/cn';

/**
 * Minimal, accessible toast system. One toast region, polite live updates, no
 * third-party dependency and no layout shift (fixed, safe-area aware).
 */

type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let counter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    counter += 1;
    const id = counter;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+0.75rem)] z-[90] flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'animate-fade-up pointer-events-auto w-full max-w-sm rounded-[4px] border px-4 py-3 text-sm shadow-[var(--shadow-raised)]',
              toast.tone === 'success' && 'border-line bg-surface text-ink',
              toast.tone === 'error' && 'border-danger/30 bg-surface text-ink',
              toast.tone === 'info' && 'border-line bg-surface text-ink',
            )}
          >
            <span
              className={cn(
                'mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle',
                toast.tone === 'success' && 'bg-success',
                toast.tone === 'error' && 'bg-danger',
                toast.tone === 'info' && 'bg-primary',
              )}
            />
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    return { showToast: () => undefined };
  }
  return context;
}
