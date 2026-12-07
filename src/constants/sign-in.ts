export const SIGN_IN_COPY = {
  back: 'Go back',
  skip: 'Skip',
  title: 'Sign in to keep watching',
  continueWithGoogle: 'Continue with Google',
  continueWithPhone: 'Continue with phone',
  openingGoogle: 'Opening Google…',
  continuingAsGuest: 'Skipping…',
  legalPrefix: 'By continuing you agree to the ',
  terms: 'Terms',
  legalJoiner: ' and ',
  privacy: 'Privacy Policy',
  legalSuffix: '.',
  appleError: 'We couldn’t sign you in with Apple. Please try again.',
  googleError: 'We couldn’t sign you in with Google. Please try again.',
  guestError: 'We couldn’t continue without an account. Check your connection and try again.',
} as const;

export const SIGN_IN_LAYOUT = {
  // Same column width as Onboarding so the push transition doesn't jump on desktop.
  maxContentWidth: 480,
  titleFontSize: 28,
  footerFontSize: 13,
  errorFontSize: 14,
} as const;

export const AUTH_CALLBACK_COPY = {
  finishing: 'Finishing sign-in…',
} as const;

export const PHONE_COPY = {
  title: 'What’s your phone number?',
  body: 'We’ll text you a 6-digit code.',
  label: 'Phone number',
  placeholder: '98765 43210',
  send: 'Send code',
  sending: 'Sending…',
  invalidNumber: 'Enter a valid phone number.',
  sendError: 'We couldn’t send the code. Check your connection and try again.',
  rateLimited: 'Too many codes requested. Please wait a few minutes.',
  otpTitle: 'Enter the code',
  otpBody: (phone: string) => `We sent a 6-digit code to ${phone}.`,
  otpLabel: '6-digit code',
  verify: 'Verify',
  verifying: 'Verifying…',
  invalidCode: 'That code isn’t right. Check it and try again.',
  expiredCode: 'That code has expired. Request a new one.',
  verifyError: 'We couldn’t verify the code. Check your connection and try again.',
  resendIn: (seconds: number) => `Resend code in ${seconds}s`,
  resend: 'Resend code',
  resent: 'New code sent.',
  changeNumber: 'Change number',
  mockHint: 'Demo mode: use code 123456.',
} as const;
