import { describe, expect, it } from 'vitest';
import { compareMoney, discountPercent, formatMoney, isMoneyValue } from '@/lib/utils/money';

describe('isMoneyValue', () => {
  it('accepts decimal strings from BMS', () => {
    expect(isMoneyValue('3200.00')).toBe(true);
    expect(isMoneyValue('0')).toBe(true);
    expect(isMoneyValue('98000')).toBe(true);
    expect(isMoneyValue('12.5')).toBe(true);
  });

  it('rejects loosely typed or negative values', () => {
    expect(isMoneyValue('-.5')).toBe(false);
    expect(isMoneyValue('12,00')).toBe(false);
    expect(isMoneyValue('12.345')).toBe(false);
    expect(isMoneyValue(3200)).toBe(false);
    expect(isMoneyValue(null)).toBe(false);
  });
});

describe('formatMoney', () => {
  it('formats with the taka symbol and thousands separators', () => {
    expect(formatMoney('3200.00')).toBe('৳3,200');
    expect(formatMoney('98000.50')).toBe('৳98,000.50');
    expect(formatMoney('999')).toBe('৳999');
  });

  it('never rounds a fractional amount away', () => {
    expect(formatMoney('0.50')).toBe('৳0.50');
    expect(formatMoney('1234.05')).toBe('৳1,234.05');
  });

  it('honours explicit options', () => {
    expect(formatMoney('3200.00', { decimals: 'always' })).toBe('৳3,200.00');
    expect(formatMoney('3200.00', { withSymbol: false })).toBe('3,200');
    expect(formatMoney('3200.00', { currency: 'USD' })).toBe('3,200 USD');
  });

  it('renders an em dash for missing or malformed values instead of NaN', () => {
    expect(formatMoney(undefined)).toBe('৳—');
    expect(formatMoney('')).toBe('৳—');
    expect(formatMoney('not-a-price')).toBe('৳—');
  });
});

describe('discountPercent', () => {
  it('computes an integer percentage from two BMS prices', () => {
    expect(discountPercent('3200.00', '3800.00')).toBe(15);
    expect(discountPercent('2000.00', '3000.00')).toBe(33);
  });

  it('returns null when there is no genuine discount', () => {
    expect(discountPercent('3800.00', '3800.00')).toBeNull();
    expect(discountPercent('4000.00', '3800.00')).toBeNull();
    expect(discountPercent(null, '3800.00')).toBeNull();
  });
});

describe('compareMoney', () => {
  it('compares without floating point drift', () => {
    expect(compareMoney('0.10', '0.10')).toBe(0);
    expect(compareMoney('0.10', '0.20')).toBe(-1);
    expect(compareMoney('3200.00', '3199.99')).toBe(1);
  });
});
