import { z } from 'zod';

/**
 * Shared primitives for the BMS Ecommerce API contract.
 *
 * Money is always a decimal string (see docs/api/bms-ecommerce-api-contract.md).
 * We deliberately never coerce money into a JavaScript number: floating point
 * arithmetic must never touch customer-facing totals.
 */

export const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
export const MONEY_MAX_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

export const moneySchema = z.string().regex(MONEY_PATTERN, 'Invalid money value');

export const currencySchema = z.string().min(3).max(3).default('BDT');

export const isoDateTimeSchema = z.string().min(1);

export const idSchema = z.string().min(1).max(120);

export const paginationSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});

export type Pagination = z.infer<typeof paginationSchema>;

export const bmsSuccessEnvelope = <T extends z.ZodTypeAny>(data: T) =>
  z.object({ ok: z.literal(true), data });

export const bmsErrorEnvelope = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    fieldErrors: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
  }),
});

export type BmsErrorEnvelope = z.infer<typeof bmsErrorEnvelope>;

/** Convert a decimal money string to integer minor units (paisa) without floats. */
export function moneyToMinorUnits(value: string): bigint | null {
  if (!MONEY_PATTERN.test(value)) return null;
  const [whole = '0', fraction = ''] = value.split('.');
  const padded = `${fraction}00`.slice(0, 2);
  return BigInt(whole) * 100n + BigInt(padded);
}
