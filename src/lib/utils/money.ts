/**
 * Money helpers.
 *
 * BMS sends money as decimal strings. We never convert a total into a JavaScript
 * float, never perform arithmetic on two totals, and never recompute a payable
 * amount in the storefront. The only arithmetic here is presentational
 * (percentage-off badges computed from two BMS-provided prices).
 */

const SYMBOLS: Record<string, string> = { BDT: '৳' };

export function isMoneyValue(value: unknown): value is string {
  return typeof value === 'string' && /^\d{1,12}(\.\d{1,2})?$/.test(value);
}

function groupDigits(integerPart: string): string {
  return integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatMoneyOptions {
  /** `auto` drops `.00` but keeps other decimals; `always` always shows 2 decimals. */
  decimals?: 'auto' | 'always';
  withSymbol?: boolean;
  currency?: string;
}

export function formatMoney(
  value: string | null | undefined,
  options: FormatMoneyOptions = {},
): string {
  const { decimals = 'auto', withSymbol = true, currency = 'BDT' } = options;
  if (!value || !isMoneyValue(value)) return withSymbol ? `${SYMBOLS[currency] ?? currency}—` : '—';

  const [integerPart = '0', fractionPart = ''] = value.split('.');
  const fraction = `${fractionPart}00`.slice(0, 2);
  const showFraction = decimals === 'always' || fraction !== '00';
  const formatted = `${groupDigits(integerPart.replace(/^0+(?=\d)/, ''))}${showFraction ? `.${fraction}` : ''}`;
  const symbol = SYMBOLS[currency];
  if (!withSymbol) return formatted;
  return symbol ? `${symbol}${formatted}` : `${formatted} ${currency}`;
}

/** Percentage discount for a "was / now" badge. Rounded down, integer only. */
export function discountPercent(
  price: string | null | undefined,
  compareAt: string | null | undefined,
): number | null {
  if (!isMoneyValue(price) || !isMoneyValue(compareAt)) return null;
  const toMinor = (value: string) => {
    const [whole = '0', frac = ''] = value.split('.');
    return BigInt(whole) * 100n + BigInt(`${frac}00`.slice(0, 2));
  };
  const now = toMinor(price);
  const before = toMinor(compareAt);
  if (before <= now || before === 0n) return null;
  const percent = Number(((before - now) * 100n) / before);
  return percent > 0 ? percent : null;
}

/** Compare two non-negative money strings. Returns -1, 0 or 1. */
export function compareMoney(a: string, b: string): number {
  const toMinor = (value: string) => {
    const [whole = '0', frac = ''] = value.split('.');
    return BigInt(whole) * 100n + BigInt(`${frac}00`.slice(0, 2));
  };
  const left = toMinor(a);
  const right = toMinor(b);
  return left === right ? 0 : left < right ? -1 : 1;
}
