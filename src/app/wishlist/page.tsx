import type { Metadata } from 'next';
import { WishlistGrid } from '@/components/wishlist/wishlist-grid';
import { getWishlistItems } from '@/features/wishlist/service';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Your wishlist',
    description: `Pieces you have saved at ${site.name}.`,
    path: '/wishlist',
    noindex: true,
    siteName: site.name,
  });
}

export default async function WishlistPage() {
  const items = await getWishlistItems();

  return (
    <div className="container-page pt-8 pb-16 md:pt-12">
      <header className="mb-6 md:mb-8">
        <p className="eyebrow mb-1.5">Saved for later</p>
        <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">
          Your wishlist
        </h1>
        <p className="mt-2 text-[0.875rem] text-ink-soft">
          {items.length > 0
            ? `${items.length} ${items.length === 1 ? 'piece' : 'pieces'} saved.`
            : 'Keep the pieces you love in one place.'}
        </p>
      </header>

      <WishlistGrid items={items} />
    </div>
  );
}
