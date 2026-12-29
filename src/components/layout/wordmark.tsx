import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

export function Wordmark({
  name,
  logoUrl,
  className,
  size = 'md',
}: {
  name: string;
  logoUrl?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'text-lg tracking-[0.22em]',
    md: 'text-[1.375rem] md:text-2xl tracking-[0.26em]',
    lg: 'text-3xl tracking-[0.28em]',
  } as const;

  return (
    <Link
      href="/"
      aria-label={`${name} — home`}
      className={cn('inline-flex items-center text-ink transition-opacity hover:opacity-80', className)}
    >
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={name}
          width={160}
          height={40}
          priority
          className="h-8 w-auto object-contain md:h-9"
        />
      ) : (
        <span className={cn('font-display font-semibold uppercase leading-none', sizes[size])}>
          {name}
        </span>
      )}
    </Link>
  );
}
