import 'server-only';
import {
  getProduct,
  getRelatedProducts,
  listBrands,
  listCategories,
  listProducts,
  listReviews,
} from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import {
  mapCategory,
  mapProductCard,
  mapProductDetail,
  mapReview,
  mapReviewSummary,
} from '@/lib/bms/mappers';
import type { ProductListQuery } from '@/lib/bms/endpoints';
import type {
  BrandView,
  CatalogueFilters,
  CataloguePage,
  CategoryView,
  ProductCardView,
  ProductDetailView,
  ProductSort,
} from './types';
import type { ReviewSummaryView, ReviewView } from '@/features/reviews/types';

const SORT_VALUES: ProductSort[] = ['featured', 'newest', 'price_asc', 'price_desc', 'title'];
const PAGE_SIZE = 12;

export const CATALOGUE_PAGE_SIZE = PAGE_SIZE;

export interface RawSearchParams {
  [key: string]: string | string[] | undefined;
}

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parseMoneyParam(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return undefined;
  return numeric.toFixed(2);
}

export function parseFilters(params: RawSearchParams): CatalogueFilters {
  const sortParam = first(params.sort) as ProductSort | undefined;
  const pageParam = Number(first(params.page));
  return {
    category: first(params.category)?.slice(0, 180) || undefined,
    brand: first(params.brand)?.slice(0, 180) || undefined,
    q: first(params.q)?.slice(0, 100).trim() || undefined,
    inStock: first(params.inStock) === 'true' ? true : undefined,
    minPrice: parseMoneyParam(first(params.minPrice)),
    maxPrice: parseMoneyParam(first(params.maxPrice)),
    sort: sortParam && SORT_VALUES.includes(sortParam) ? sortParam : 'featured',
    page: Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1,
  };
}

function toBmsQuery(filters: CatalogueFilters): ProductListQuery {
  return {
    q: filters.q,
    category: filters.category,
    brand: filters.brand,
    inStock: filters.inStock,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    sort: filters.sort === 'featured' ? 'newest' : filters.sort,
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
}

export async function getCatalogue(filters: CatalogueFilters): Promise<CataloguePage> {
  const response = await listProducts(toBmsQuery(filters));
  return {
    products: response.products.map(mapProductCard),
    pagination: response.pagination,
  };
}

export async function getFeaturedProducts(limit = 8): Promise<ProductCardView[]> {
  try {
    const response = await listProducts({ featured: true, pageSize: Math.min(limit, 24), page: 1 });
    if (response.products.length > 0) return response.products.map(mapProductCard);
  } catch (error) {
    if (!isBmsError(error)) throw error;
  }
  return [];
}

export async function getNewArrivals(limit = 8): Promise<ProductCardView[]> {
  try {
    const response = await listProducts({ sort: 'newest', pageSize: Math.min(limit, 24), page: 1 });
    return response.products.map(mapProductCard);
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

export async function getCategories(): Promise<CategoryView[]> {
  try {
    const response = await listCategories();
    return response.categories.map(mapCategory);
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

export async function getBrands(): Promise<BrandView[]> {
  try {
    const response = await listBrands();
    return response.brands.map((brand) => ({ id: brand.id, name: brand.name, slug: brand.slug }));
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

export interface ProductPageData {
  product: ProductDetailView;
}

/** Returns null when the product does not exist (or is unpublished). */
export async function getProductBySlug(slug: string): Promise<ProductDetailView | null> {
  try {
    const response = await getProduct(slug);
    return mapProductDetail(response.product);
  } catch (error) {
    if (isBmsError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function getRelated(productId: string, limit = 8): Promise<ProductCardView[]> {
  try {
    const response = await getRelatedProducts(productId, limit);
    return response.products.map(mapProductCard);
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

export interface ProductReviewsData {
  reviews: ReviewView[];
  summary: ReviewSummaryView;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function getProductReviews(productId: string, page = 1): Promise<ProductReviewsData> {
  try {
    const response = await listReviews(productId, { page, pageSize: 10 });
    return {
      reviews: response.reviews.map(mapReview),
      summary: mapReviewSummary(response),
      pagination: response.pagination ?? {
        page,
        pageSize: 10,
        total: response.reviews.length,
        totalPages: 1,
      },
    };
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return {
      reviews: [],
      summary: { reviewCount: 0, breakdown: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } },
      pagination: { page, pageSize: 10, total: 0, totalPages: 0 },
    };
  }
}
