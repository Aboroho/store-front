import { z } from 'zod';
import { idSchema, isoDateTimeSchema } from './common';

/**
 * `GET /site` — main public site configuration.
 *
 * The example in the integration contract documents the fields below. Optional
 * fields are modelled as optional/nullable because the contract states the
 * example is not a fixed configuration.
 */
export const siteTrackingSchema = z.object({
  metaPixelId: z.string().nullable().optional(),
  googleMeasurementId: z.string().nullable().optional(),
  tiktokPixelId: z.string().nullable().optional(),
});

export const siteConfigSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  publicBaseUrl: z.string().nullable().optional(),
  currency: z.string().min(3).max(3),
  codEnabled: z.boolean(),
  guestCheckoutEnabled: z.boolean(),
  logoUrl: z.string().nullable().optional(),
  contactEmail: z.string().nullable().optional(),
  contactPhone: z.string().nullable().optional(),
  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
  tracking: siteTrackingSchema.optional(),
});

export type SiteConfig = z.infer<typeof siteConfigSchema>;

/**
 * `GET /locations`
 *
 * Documented (with `?district=`): `{ district, division, upazilas }`.
 * The division/district index shape returned without a query parameter is NOT
 * documented in the contract. We parse it defensively (see `locationIndexSchema`)
 * and never invent district data: if the payload cannot be interpreted, callers
 * fall back to the district lists reported by `/shipping/methods`.
 */
const namedEntry = z.union([
  z.string(),
  z.object({ name: z.string().optional(), title: z.string().optional() }).loose(),
]);

export const locationDistrictSchema = z.object({
  district: z.string(),
  division: z.string().optional(),
  upazilas: z.array(z.string()).optional(),
});

export const locationIndexSchema = z
  .object({
    divisions: z.array(namedEntry).optional(),
    districts: z.array(namedEntry).optional(),
  })
  .loose();

export type LocationIndex = z.infer<typeof locationIndexSchema>;
export type LocationDistrict = z.infer<typeof locationDistrictSchema>;

/** `GET /payments/methods` */
export const paymentMethodsSchema = z.object({
  currency: z.string().optional(),
  methods: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      enabled: z.boolean().optional(),
    }),
  ),
});

/** `GET /tracking/config` */
export const trackingConfigSchema = z.object({
  metaPixelId: z.string().nullable().optional(),
  googleMeasurementId: z.string().nullable().optional(),
  tiktokPixelId: z.string().nullable().optional(),
  enabledEvents: z.record(z.string(), z.boolean()).optional(),
});

export type TrackingConfig = z.infer<typeof trackingConfigSchema>;

/** `GET /health` */
export const healthSchema = z.object({
  status: z.string(),
  site: z.string().nullable().optional(),
  checkedAt: z.string().optional(),
});

export const pageSummarySchema = z.object({
  id: idSchema,
  slug: z.string(),
  title: z.string(),
  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
  publishedAt: isoDateTimeSchema.nullable().optional(),
  updatedAt: isoDateTimeSchema.nullable().optional(),
});

export const cmsPageSchema = pageSummarySchema.extend({
  content: z.string().nullable().optional(),
});

export type CmsPage = z.infer<typeof cmsPageSchema>;

export const bannerSchema = z.object({
  id: idSchema,
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  imageUrl: z.string(),
  mobileImageUrl: z.string().nullable().optional(),
  altText: z.string().nullable().optional(),
  ctaText: z.string().nullable().optional(),
  ctaUrl: z.string().nullable().optional(),
  placement: z.string(),
  sortOrder: z.number().optional(),
});

export type Banner = z.infer<typeof bannerSchema>;
