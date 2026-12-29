export interface ReviewView {
  id: string;
  rating: number;
  title?: string;
  body: string;
  authorName: string;
  verifiedPurchase: boolean;
  createdAt?: string;
}

export interface ReviewSummaryView {
  averageRating?: number;
  reviewCount: number;
  breakdown: Record<'1' | '2' | '3' | '4' | '5', number>;
}
