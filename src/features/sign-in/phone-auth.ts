import { supabase } from '@/lib/supabase';
import { continueAsGuest } from '@/features/sign-in/auth-actions';

/** Mock OTP for demos before an SMS provider exists. Off unless EXPO_PUBLIC_MOCK_OTP=1; never set it in production. */
export const MOCK_OTP_ENABLED = process.env.EXPO_PUBLIC_MOCK_OTP === '1';
export const MOCK_OTP_CODE = '123456';
export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 30;

export type OtpFailure = 'invalid' | 'expired' | 'rate-limited' | 'failed' | 'network';
// `failed`: the server refused the request for a reason that isn't the code (provider off, bad request).

export class OtpError extends Error {
  constructor(readonly kind: OtpFailure) {
    super(kind);
  }
}

/** Digits only, `+` kept. A bare 10-digit number is read as Indian (+91). Null when it can't be a phone number. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  const e164 = digits.startsWith('+') ? `+${digits.slice(1).replace(/\+/g, '')}` : digits.length === 10 ? `+91${digits}` : `+${digits}`;
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

/** `+919876543210` → `+91 98765 43210` for display. */
export function formatPhone(e164: string): string {
  return e164.startsWith('+91') && e164.length === 13 ? `+91 ${e164.slice(3, 8)} ${e164.slice(8)}` : e164;
}

function kindOf(error: { status?: number; code?: string; message?: string }): OtpFailure {
  if (error.status === 429 || error.code === 'over_sms_send_rate_limit') return 'rate-limited';
  if (error.code === 'otp_expired') return 'expired';
  // Only a genuinely wrong code is 'invalid'; Supabase sends no specific code for it on older servers.
  if (error.code === 'invalid_credentials' || error.code === 'otp_invalid') return 'invalid';
  if (!error.code && (error.status === 400 || error.status === 401 || error.status === 403)) return 'invalid';
  if (error.status && error.status < 500) return 'failed';
  return 'network';
}

export async function requestOtp(phone: string): Promise<void> {
  if (MOCK_OTP_ENABLED) return;
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) throw new OtpError(kindOf(error));
}

export async function verifyOtp(phone: string, code: string): Promise<void> {
  if (MOCK_OTP_ENABLED) {
    if (code !== MOCK_OTP_CODE) throw new OtpError('invalid');
    await continueAsGuest();
    return;
  }
  const { error } = await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' });
  if (error) throw new OtpError(kindOf(error));
}
