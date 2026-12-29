/** UI view models for the catalogue. Decoupled from raw BMS API shapes. */

export interface ProductImageView {
  url: string;
  alt: string;
  position: number;
}

export interface ProductAttributeValue {
  value: string;
  valueId?: string;
  /** False when no variant with this value is in stock. */
  available: boolean;
}

export interface ProductAttributeGroup {
  name: string;
  values: ProductAttributeValue[];
}

export interface VariantView {
  /** BMS stock item id — the only id used for cart and order lines. */
  stockItemId: string;
  sku?: string;
  label: string;
  price: string;
  compareAtPrice?: string;
  onSale: boolean;
  available: number;
  inStock: boolean;
  imageUrl?: string;
  attributes: Array<{ name: string; value: string }>;
}

export interface ProductCardView {
  id: string;
  slug: string;
  title: string;
  category?: string;
  brand?: string;
  imageUrl?: string;
  imageAlt: string;
  priceFrom?: string;
  compareAtPrice?: string;
  discountPercent?: number;
  inStock: boolean;
  featured: boolean;
  /** Whether the product needs an attribute choice before it can be added to the cart. */
  requiresVariantSelection: boolean;
  variantCount: number;
}

export interface SizeGuideView {
  title?: string;
  notes?: string;
  categoryName?: string;
  columns: string[];
  rows: string[][];
}

export interface ProductDetailView extends ProductCardView {
  shortDescription?: string;
  descriptionHtml?: string;
  images: ProductImageView[];
  specifications: Array<{ label: string; value: string }>;
  variants: VariantView[];
  attributeGroups: ProductAttributeGroup[];
  sizeGuide?: SizeGuideView;
  seo: { title?: string; description?: string; canonicalUrl?: string };
  social: { title?: string; description?: string; imageUrl?: string };
  tags: string[];
}

export interface CategoryView {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  productCount?: number;
}

export interface BrandView {
  id: string;
  name: string;
  slug: string;
}

export type ProductSort = 'featured' | 'newest' | 'price_asc' | 'price_desc' | 'title';

export interface CatalogueFilters {
  category?: string;
  brand?: string;
  q?: string;
  inStock?: boolean;
  minPrice?: string;
  maxPrice?: string;
  sort: ProductSort;
  page: number;
}

export interface CataloguePage {
  products: ProductCardView[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}
