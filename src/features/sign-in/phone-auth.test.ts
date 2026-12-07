import { formatPhone, normalizePhone } from '@/features/sign-in/phone-auth';
jest.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }));
jest.mock('@/features/sign-in/auth-actions', () => ({ continueAsGuest: jest.fn() }));


describe('normalizePhone', () => {
  it('reads a bare 10-digit number as +91', () => expect(normalizePhone('98765 43210')).toBe('+919876543210'));
  it('keeps a typed country code', () => expect(normalizePhone('+1 (415) 555-0132')).toBe('+14155550132'));
  it('rejects too short or non-numbers', () => {
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('abc')).toBeNull();
  });
  it('formats Indian numbers in groups', () => expect(formatPhone('+919876543210')).toBe('+91 98765 43210'));
});
