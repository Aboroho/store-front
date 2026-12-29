import { describe, expect, it } from 'vitest';
import { checkoutFormSchema, normalizeBdPhone } from '@/features/checkout/schema';

describe('normalizeBdPhone', () => {
  it('accepts every common local and international form', () => {
    for (const input of ['01712345678', '+8801712345678', '8801712345678', '008801712345678']) {
      expect(normalizeBdPhone(input)).toBe('01712345678');
    }
  });

  it('tolerates spaces and dashes', () => {
    expect(normalizeBdPhone('017-1234 5678')).toBe('01712345678');
  });

  it('rejects numbers that are not Bangladeshi mobiles', () => {
    expect(normalizeBdPhone('01212345678')).toBeNull();
    expect(normalizeBdPhone('0171234567')).toBeNull();
    expect(normalizeBdPhone('017123456789')).toBeNull();
    expect(normalizeBdPhone('')).toBeNull();
    expect(normalizeBdPhone('not a phone')).toBeNull();
  });
});

const valid = {
  customerName: 'Nusrat Jahan',
  customerPhone: '01712345678',
  customerAltPhone: '',
  deliveryAddress: 'House 12, Road 5, Gulshan 1',
  deliveryDistrict: 'Dhaka',
  deliveryUpazila: 'Gulshan',
  deliveryNote: 'Call before delivery',
};

describe('checkoutFormSchema', () => {
  it('accepts a complete guest checkout payload', () => {
    const parsed = checkoutFormSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.customerPhone).toBe('01712345678');
      expect(parsed.data.deliveryAddress).toBe('House 12, Road 5, Gulshan 1');
    }
  });

  it('turns blank optional fields into undefined', () => {
    const parsed = checkoutFormSchema.parse({ ...valid, deliveryUpazila: '', deliveryNote: '' });
    expect(parsed.deliveryUpazila).toBeUndefined();
    expect(parsed.deliveryNote).toBeUndefined();
  });

  it('rejects an invalid phone with a field-friendly message', () => {
    const parsed = checkoutFormSchema.safeParse({ ...valid, customerPhone: '12345' });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toMatch(/valid Bangladeshi mobile/);
    }
  });

  it('requires a district', () => {
    expect(checkoutFormSchema.safeParse({ ...valid, deliveryDistrict: '  ' }).success).toBe(false);
  });

  it('rejects unreasonably long free text', () => {
    expect(
      checkoutFormSchema.safeParse({ ...valid, deliveryNote: 'x'.repeat(501) }).success,
    ).toBe(false);
  });

  it('strips unknown keys so a client cannot smuggle prices or totals', () => {
    const parsed = checkoutFormSchema.parse({
      ...valid,
      total: '1.00',
      deliveryCharge: '0.00',
      paymentMethod: 'BKASH',
    });
    expect(parsed).not.toHaveProperty('total');
    expect(parsed).not.toHaveProperty('deliveryCharge');
    expect(parsed).not.toHaveProperty('paymentMethod');
  });
});
