import { z } from 'zod';

/**
 * Checkout form contract (shared by the browser form and the route handler).
 * Both sides validate; the server validation is the control.
 */

export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  let normalized = digits;
  if (normalized.startsWith('+880')) normalized = `0${normalized.slice(4)}`;
  else if (normalized.startsWith('880')) normalized = `0${normalized.slice(3)}`;
  else if (normalized.startsWith('00880')) normalized = `0${normalized.slice(5)}`;
  if (!/^01[3-9]\d{8}$/.test(normalized)) return null;
  return normalized;
}

const phoneField = z
  .string()
  .trim()
  .min(1, 'Enter your mobile number.')
  .max(32)
  .refine((value) => normalizeBdPhone(value) !== null, 'Enter a valid Bangladeshi mobile number.');

const optionalPhoneField = z
  .string()
  .trim()
  .max(32)
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => value === undefined || normalizeBdPhone(value) !== null, 'Enter a valid mobile number.');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const checkoutFormSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'Enter your full name.')
    .max(150, 'Name is too long.'),
  customerPhone: phoneField,
  customerAltPhone: optionalPhoneField,
  deliveryAddress: z
    .string()
    .trim()
    .min(3, 'Enter your street address.')
    .max(500, 'Address is too long.'),
  deliveryDistrict: z.string().trim().min(1, 'Select your district.'),
  deliveryUpazila: optionalText(120),
  deliveryNote: optionalText(500),
});

export type CheckoutFormValues = z.input<typeof checkoutFormSchema>;
export type CheckoutPayload = z.output<typeof checkoutFormSchema>;

/** Payload accepted by `POST /api/checkout/order` (no client-supplied prices). */
export const placeOrderRequestSchema = checkoutFormSchema;

/** Payload accepted by `POST /api/checkout/quote`. */
export const checkoutQuoteRequestSchema = z
  .object({
    district: z.string().trim().max(120).optional(),
    deliveryUpazila: z.string().trim().max(120).optional(),
  })
  .strict();

export type CheckoutQuoteRequest = z.infer<typeof checkoutQuoteRequestSchema>;
