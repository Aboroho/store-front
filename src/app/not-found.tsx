import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="eyebrow mb-3">404</p>
      <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.75rem]">
        This page has slipped away
      </h1>
      <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-ink-soft">
        The page you were looking for may have moved or sold out. Our collection is still here to
        browse.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link href="/products">Shop the collection</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/search">Search the store</Link>
        </Button>
      </div>
      <p className="mt-6 text-[0.8125rem] text-ink-soft">
        Need a hand?{' '}
        <Link href="/contact" className="text-primary underline-offset-4 hover:underline">
          Contact our team
        </Link>
      </p>
    </div>
  );
}
