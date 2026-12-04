export const SIGN_IN_COPY = {
  back: 'Go back',
  skip: 'Skip',
  title: 'Sign in to keep watching',
  continueWithGoogle: 'Continue with Google',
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
