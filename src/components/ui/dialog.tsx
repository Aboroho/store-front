'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

export const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    variant?: 'sheet' | 'center';
    hideClose?: boolean;
  }
>(function DialogContent({ className, children, variant = 'center', hideClose, ...props }, ref) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-ink/40 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_0.2s_ease-out]" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed z-[101] bg-surface shadow-[var(--shadow-raised)] focus:outline-none',
          variant === 'sheet' &&
            'inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[10px] border-t border-line p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] data-[state=open]:animate-[fade-up_0.28s_var(--ease-out-soft)] md:inset-0 md:m-auto md:h-fit md:max-w-lg md:rounded-[6px] md:border md:p-6',
          variant === 'center' &&
            'inset-x-3 top-1/2 max-h-[90vh] -translate-y-1/2 overflow-y-auto rounded-[6px] p-5 data-[state=open]:animate-[fade-in_0.2s_ease-out] md:inset-x-0 md:mx-auto md:w-[min(42rem,calc(100vw-3rem))] md:p-6',
          className,
        )}
        {...props}
      >
        {children}
        {hideClose ? null : (
          <DialogPrimitive.Close
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-muted hover:text-ink"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
