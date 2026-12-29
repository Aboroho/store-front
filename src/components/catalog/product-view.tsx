'use client';

import { useCallback, useState } from 'react';
import { ProductGallery } from './product-gallery';
import { PurchasePanel } from './purchase-panel';
import type { ProductDetailView } from '@/features/catalog/types';

/**
 * Client shell that keeps the gallery and the variant selector in sync: choosing a
 * variant shows that variant's image (already resolved by BMS — no inheritance logic
 * is recreated here).
 */
export function ProductView({
  product,
  initialSaved,
}: {
  product: ProductDetailView;
  initialSaved: boolean;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  const handleVariantImageChange = useCallback(
    (imageUrl: string | undefined) => {
      if (!imageUrl) return;
      const index = product.images.findIndex((image) => image.url === imageUrl);
      if (index >= 0) setActiveIndex(index);
    },
    [product.images],
  );

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10 lg:gap-14">
      <div className="md:sticky md:top-24 md:self-start">
        <ProductGallery
          images={product.images}
          title={product.title}
          activeIndex={activeIndex}
          onSelect={setActiveIndex}
        />
      </div>
      <div className="pb-24 md:pb-0">
        <PurchasePanel
          product={product}
          initialSaved={initialSaved}
          onVariantImageChange={handleVariantImageChange}
        />
      </div>
    </div>
  );
}
