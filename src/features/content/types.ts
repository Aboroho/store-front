export interface BannerView {
  id: string;
  title?: string;
  description?: string;
  imageUrl: string;
  mobileImageUrl?: string;
  altText: string;
  ctaText?: string;
  ctaUrl?: string;
  placement: string;
}

export interface CmsPageView {
  slug: string;
  title: string;
  contentHtml?: string;
  seoTitle?: string;
  seoDescription?: string;
  updatedAt?: string;
}
