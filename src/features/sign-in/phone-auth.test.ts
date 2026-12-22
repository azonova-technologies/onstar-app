import { formatPhone, normalizePhone, OtpError, requestOtp, verifyOtp } from '@/features/sign-in/phone-auth';

const mockVerifyOtp = jest.fn();
const mockSignInWithOtp = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { verifyOtp: (...a: unknown[]) => mockVerifyOtp(...a), signInWithOtp: (...a: unknown[]) => mockSignInWithOtp(...a) } },
}));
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

describe('failure kinds', () => {
  const kindOfVerify = async (error: object) => {
    mockVerifyOtp.mockResolvedValue({ error });
    return verifyOtp('+919876543210', '123456').then(
      () => null,
      (failure: unknown) => (failure instanceof OtpError ? failure.kind : 'not-otp-error'),
    );
  };

  it('a wrong code is invalid', async () => {
    expect(await kindOfVerify({ status: 403, code: 'invalid_credentials' })).toBe('invalid');
    expect(await kindOfVerify({ status: 400 })).toBe('invalid');
  });
  it('an expired code is expired', async () => expect(await kindOfVerify({ status: 403, code: 'otp_expired' })).toBe('expired'));
  it('429 is rate-limited', async () => expect(await kindOfVerify({ status: 429 })).toBe('rate-limited'));
  it('a 422 (e.g. phone provider disabled) is not reported as a wrong code', async () => {
    expect(await kindOfVerify({ status: 422, code: 'phone_provider_disabled' })).toBe('failed');
  });
  it('a 5xx or no status is a network failure', async () => {
    expect(await kindOfVerify({ status: 500 })).toBe('network');
    expect(await kindOfVerify({})).toBe('network');
  });
  it('the same mapping applies when requesting a code', async () => {
    mockSignInWithOtp.mockResolvedValue({ error: { status: 422, code: 'sms_send_failed' } });
    await expect(requestOtp('+919876543210')).rejects.toMatchObject({ kind: 'failed' });
  });
});
