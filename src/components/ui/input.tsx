import * as React from 'react';
import { cn } from '@/lib/utils/cn';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type = 'text', ...props }, ref) {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          'h-12 w-full rounded-[4px] border border-line-strong bg-surface px-3.5 text-[0.9375rem] text-ink placeholder:text-ink-soft/70',
          'transition-colors duration-150 hover:border-ink-soft/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30',
          'disabled:cursor-not-allowed disabled:bg-muted aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20',
          className,
        )}
        {...props}
      />
    );
  },
);

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-24 w-full rounded-[4px] border border-line-strong bg-surface px-3.5 py-3 text-[0.9375rem] text-ink placeholder:text-ink-soft/70',
        'transition-colors duration-150 hover:border-ink-soft/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30',
        'aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20',
        className,
      )}
      {...props}
    />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          'h-12 w-full appearance-none rounded-[4px] border border-line-strong bg-surface pl-3.5 pr-10 text-[0.9375rem] text-ink',
          'transition-colors duration-150 hover:border-ink-soft/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30',
          'aria-[invalid=true]:border-danger disabled:bg-muted disabled:text-ink-soft',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
});
