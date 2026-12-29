import 'server-only';
import { getPage, listBanners, listPages } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import { mapBanner, mapCmsPage } from '@/lib/bms/mappers';
import type { BannerView, CmsPageView } from './types';

/**
 * CMS content service. Pages and banners are published by BMS; the storefront never
 * invents promotions, banners or policy text.
 */

export async function getHomeBanners(): Promise<BannerView[]> {
  try {
    const response = await listBanners('HOME_HERO');
    const banners = response.banners
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(mapBanner);
    if (banners.length > 0) return banners;
    // Placements other than HOME_HERO are optional; fall back to any published banner.
    const all = await listBanners();
    return all.banners
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(mapBanner)
      .slice(0, 3);
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

/**
 * Announcement strip copy. Only rendered when the store has published a banner for
 * the `ANNOUNCEMENT` placement — the storefront never invents a promotion or a
 * shipping promise to fill the bar.
 */
export async function getAnnouncementBanner(): Promise<BannerView | null> {
  try {
    const response = await listBanners('ANNOUNCEMENT');
    const banner = response.banners
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(mapBanner)[0];
    return banner ?? null;
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return null;
  }
}

export async function getPromoBanners(): Promise<BannerView[]> {
  try {
    const response = await listBanners('HOME_PROMO');
    return response.banners.map(mapBanner);
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

export async function getCmsPage(slug: string): Promise<CmsPageView | null> {
  try {
    const response = await getPage(slug);
    if (response.notModified || !response.data) return null;
    return mapCmsPage(response.data.page);
  } catch (error) {
    if (isBmsError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function getPublishedPages(): Promise<Array<{ slug: string; title: string }>> {
  try {
    const response = await listPages();
    return response.pages.map((page) => ({ slug: page.slug, title: page.title }));
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}
