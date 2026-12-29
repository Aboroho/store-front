import type { Metadata } from 'next';
import { BRAND } from '@/config/brand';

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface PageMetadataInput {
  title: string;
  description?: string;
  path: string;
  imageUrl?: string;
  imageAlt?: string;
  noindex?: boolean;
  type?: 'website' | 'article';
  siteName?: string;
  keywords?: string[];
}

/**
 * Consistent, unique metadata for every page: canonical URL, Open Graph, Twitter card
 * and explicit robots directives where a page must stay out of the index.
 */
/**
 * BMS SEO titles sometimes already carry the store name ("Privacy policy · Tasnim").
 * The layout applies a `%s · Tasnim` template, so those titles are emitted absolute to
 * avoid "Tasnim · Tasnim".
 */
function alreadyBranded(title: string, siteName: string): boolean {
  const trimmed = title.trim();
  return (
    trimmed.endsWith(`· ${siteName}`) ||
    trimmed.endsWith(`| ${siteName}`) ||
    trimmed.endsWith(`— ${siteName}`) ||
    trimmed.endsWith(`- ${siteName}`)
  );
}

export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const siteName = input.siteName ?? BRAND.name;
  const url = absoluteUrl(input.path);
  const image = input.imageUrl ? absoluteUrl(input.imageUrl) : undefined;

  return {
    title: alreadyBranded(input.title, siteName) ? { absolute: input.title } : input.title,
    description: input.description,
    keywords: input.keywords,
    alternates: { canonical: url },
    robots: input.noindex
      ? { index: false, follow: true, googleBot: { index: false, follow: true } }
      : { index: true, follow: true },
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName,
      locale: BRAND.locale,
      type: input.type ?? 'website',
      images: image ? [{ url: image, alt: input.imageAlt ?? input.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
      images: image ? [image] : undefined,
    },
  };
}
