import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { ProductView } from '@/components/catalog/product-view';
import { ProductInfo } from '@/components/catalog/product-info';
import { ReviewSection } from '@/components/catalog/review-section';
import { ProductGrid, SectionHeading } from '@/components/catalog/product-grid';
import { JsonLdScript } from '@/components/seo/json-ld';
import { TrackEvent } from '@/components/analytics/track-event';
import {
  getProductBySlug,
  getProductReviews,
  getRelated,
} from '@/features/catalog/service';
import { getWishlistProductIds } from '@/features/wishlist/service';
import { getCurrentCustomer } from '@/lib/session/customer';
import { getSite } from '@/lib/site';
import { getDeliveryOverview } from '@/features/commerce/delivery';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd, productJsonLd } from '@/lib/seo/jsonld';

export const revalidate = 120;

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const [site, product] = await Promise.all([getSite(), getProductBySlug(slug)]);

  if (!product) {
    return buildPageMetadata({
      title: 'Product not found',
      path: `/products/${slug}`,
      noindex: true,
      siteName: site.name,
    });
  }

  const description =
    product.seo.description ??
    product.social.description ??
    product.shortDescription ??
    `${product.title} at ${site.name}${site.codEnabled ? ' — cash on delivery across Bangladesh' : ''}.`;

  return buildPageMetadata({
    title: product.seo.title ?? product.social.title ?? product.title,
    description,
    path: product.seo.canonicalUrl ?? `/products/${product.slug}`,
    imageUrl: product.social.imageUrl ?? product.images[0]?.url,
    imageAlt: product.images[0]?.alt ?? product.title,
    type: 'website',
    siteName: site.name,
    keywords: [product.title, product.category, `${site.name} ${product.category ?? ''}`].filter(
      (keyword): keyword is string => Boolean(keyword),
    ),
  });
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, reviews, customer, wishlistIds, site, delivery] = await Promise.all([
    getRelated(product.id, 4),
    getProductReviews(product.id, 1),
    getCurrentCustomer(),
    getWishlistProductIds(),
    getSite(),
    getDeliveryOverview(),
  ]);

  const inWishlist = wishlistIds.includes(product.id);
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/products' },
    ...(product.category
      ? [
          {
            name: product.category,
            path: `/products?category=${encodeURIComponent(product.category.toLowerCase().replace(/\s+/g, '-'))}`,
          },
        ]
      : []),
    { name: product.title, path: `/products/${product.slug}` },
  ];

  return (
    <div className="container-page pt-4 md:pt-8">
      <nav aria-label="Breadcrumb" className="mb-4 hidden md:block">
        <ol className="flex flex-wrap items-center gap-1 text-[0.75rem] text-ink-soft">
          {breadcrumbs.map((crumb, index) => (
            <li key={crumb.path} className="flex items-center gap-1">
              {index > 0 ? <ChevronRight className="h-3 w-3" aria-hidden="true" /> : null}
              {index === breadcrumbs.length - 1 ? (
                <span aria-current="page" className="text-ink">
                  {crumb.name}
                </span>
              ) : (
                <Link href={crumb.path} className="hover:text-primary">
                  {crumb.name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <ProductView product={product} initialSaved={inWishlist} codEnabled={site.codEnabled} />

      <ProductInfo product={product} delivery={delivery} />

      <ReviewSection
        productId={product.id}
        productSlug={product.slug}
        reviews={reviews.reviews}
        summary={reviews.summary}
        isSignedIn={Boolean(customer)}
        customerName={customer?.name}
      />

      {related.length > 0 ? (
        <section className="mt-16 md:mt-20">
          <SectionHeading eyebrow="You may also like" title="Complete the look" href="/products" />
          <ProductGrid products={related} prefetchCount={2} />
        </section>
      ) : null}

      <TrackEvent
        event="ViewContent"
        payload={{
          content_ids: product.variants.map((variant) => variant.stockItemId).slice(0, 20),
          content_name: product.title,
          content_type: 'product',
          value: product.priceFrom,
          currency: 'BDT',
          path: `/products/${product.slug}`,
        }}
      />

      <JsonLdScript
        data={[
          productJsonLd(product, { reviews: reviews.summary }),
          breadcrumbJsonLd(breadcrumbs),
        ]}
      />
    </div>
  );
}
