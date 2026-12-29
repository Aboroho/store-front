import { z } from 'zod';
import { idSchema, isoDateTimeSchema, moneySchema, paginationSchema } from './common';

export const categorySchema = z
  .object({
    id: idSchema,
    name: z.string(),
    slug: z.string(),
    description: z.string().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
    productCount: z.number().int().nullable().optional(),
    parentId: z.string().nullable().optional(),
    sortOrder: z.number().nullable().optional(),
  })
  .loose();

export type Category = z.infer<typeof categorySchema>;

export const brandSchema = z
  .object({
    id: idSchema,
    name: z.string(),
    slug: z.string(),
    logoUrl: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
  })
  .loose();

export type Brand = z.infer<typeof brandSchema>;

export const productImageSchema = z
  .object({
    url: z.string(),
    alt: z.string().nullable().optional(),
    position: z.number().nullable().optional(),
  })
  .loose();

export type ProductImage = z.infer<typeof productImageSchema>;

export const variantAttributeSchema = z
  .object({
    attributeId: z.string().nullable().optional(),
    attribute: z.string(),
    valueId: z.string().nullable().optional(),
    value: z.string(),
    slug: z.string().nullable().optional(),
    attributeSlug: z.string().nullable().optional(),
  })
  .loose();

export type VariantAttribute = z.infer<typeof variantAttributeSchema>;

export const specificationSchema = z
  .object({
    label: z.string(),
    value: z.string(),
  })
  .loose();

export const productVariantSchema = z
  .object({
    /** Stock item ID — the identifier used for cart and order lines. */
    id: idSchema,
    sku: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    variant: z.string().nullable().optional(),
    price: moneySchema,
    listPrice: moneySchema.nullable().optional(),
    sellingPrice: moneySchema.nullable().optional(),
    discountPrice: moneySchema.nullable().optional(),
    onSale: z.boolean().nullable().optional(),
    attributes: z.array(variantAttributeSchema).nullable().optional(),
    available: z.number().int().nullable().optional(),
    inStock: z.boolean().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
  })
  .loose();

export type ProductVariant = z.infer<typeof productVariantSchema>;

export const productListItemSchema = z
  .object({
    id: idSchema,
    title: z.string(),
    slug: z.string(),
    category: z.string().nullable().optional(),
    brand: z.string().nullable().optional(),
    featured: z.boolean().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
    priceFrom: moneySchema.nullable().optional(),
    inStock: z.boolean().nullable().optional(),
    variants: z.array(productVariantSchema).optional(),
  })
  .loose();

export type ProductListItem = z.infer<typeof productListItemSchema>;

/**
 * Product detail. The contract documents the core fields and explicitly notes that
 * additional structured fields (short/long descriptions, SEO, social, tags, size
 * guide, variant images, ...) may be present. Everything beyond the documented core
 * is modelled as optional and treated as "unconfirmed" in the documentation.
 */
export const sizeGuideSchema = z
  .object({
    title: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    categoryName: z.string().nullable().optional(),
    chart: z
      .object({
        columns: z.array(z.string()).min(1),
        rows: z.array(z.array(z.string())),
      })
      .nullable()
      .optional(),
  })
  .loose();

export type SizeGuide = z.infer<typeof sizeGuideSchema>;

export const productDetailSchema = z
  .object({
    id: idSchema,
    title: z.string(),
    slug: z.string(),
    category: z.string().nullable().optional(),
    categorySlug: z.string().nullable().optional(),
    brand: z.string().nullable().optional(),
    brandSlug: z.string().nullable().optional(),
    shortDescription: z.string().nullable().optional(),
    shortDescriptionHtml: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    descriptionHtml: z.string().nullable().optional(),
    longDescription: z.string().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
    images: z.array(productImageSchema).nullable().optional(),
    specifications: z.array(specificationSchema).nullable().optional(),
    variants: z.array(productVariantSchema),
    featured: z.boolean().nullable().optional(),
    tags: z.array(z.string()).nullable().optional(),
    seo: z
      .object({
        title: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        canonicalUrl: z.string().nullable().optional(),
      })
      .loose()
      .nullable()
      .optional(),
    social: z
      .object({
        title: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        imageUrl: z.string().nullable().optional(),
      })
      .loose()
      .nullable()
      .optional(),
    /**
     * Informational size chart from BMS (`resolveEffectiveSizeGuide`): the product
     * override when set, otherwise the category guide. Purely a reference table —
     * purchasable sizes remain variant attributes.
     */
    sizeGuide: sizeGuideSchema.nullable().optional(),
  })
  .loose();

export type ProductDetail = z.infer<typeof productDetailSchema>;

export const productListResponseSchema = z.object({
  products: z.array(productListItemSchema),
  pagination: paginationSchema,
});

export type ProductListResponse = z.infer<typeof productListResponseSchema>;

export const productDetailResponseSchema = z.object({
  product: productDetailSchema,
});

/** Search suggestions: the response shape is not documented in the contract. */
export const searchSuggestionSchema = z
  .object({
    title: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    slug: z.string().nullable().optional(),
    url: z.string().nullable().optional(),
    type: z.string().nullable().optional(),
    imageUrl: z.string().nullable().optional(),
    price: moneySchema.nullable().optional(),
  })
  .loose();

export type SearchSuggestion = z.infer<typeof searchSuggestionSchema>;

export const reviewSchema = z
  .object({
    id: idSchema,
    rating: z.number().int().min(1).max(5),
    title: z.string().nullable().optional(),
    body: z.string(),
    authorName: z.string().nullable().optional(),
    verifiedPurchase: z.boolean().optional(),
    createdAt: isoDateTimeSchema,
  })
  .loose();

export type Review = z.infer<typeof reviewSchema>;

export const reviewSummarySchema = z.object({
  productId: z.string(),
  averageRating: z.number().nullable().optional(),
  reviewCount: z.number().int().min(0).optional(),
  breakdown: z.record(z.string(), z.number()).optional(),
});

export type ReviewSummary = z.infer<typeof reviewSummarySchema>;

export const reviewsResponseSchema = z.object({
  summary: reviewSummarySchema.optional(),
  reviews: z.array(reviewSchema),
  pagination: paginationSchema.optional(),
});

export type ReviewsResponse = z.infer<typeof reviewsResponseSchema>;
