import { Platform } from 'react-native';

/** OAuth redirect path (no leading slash — `makeRedirectUri` adds the separator). Must match `ROUTES.authCallback`. */
export const AUTH_CALLBACK_PATH = 'auth/callback';

export const OAUTH_PROVIDER = 'google';

/** Sign in with Apple: offered on iOS only, through the system sheet (App Store guideline 4.8). */
export const APPLE_PROVIDER = 'apple';

/** `expo-apple-authentication`'s code for a closed Apple sheet. */
export const APPLE_CANCELLED_CODE = 'ERR_REQUEST_CANCELED';

/** The sign-in choices this platform offers, for copy that names them. */
export const SIGN_IN_PROVIDERS = Platform.OS === 'ios' ? 'Apple, Google or phone' : 'Google or phone';

/** Query / fragment keys Supabase puts on the redirect URL. */
export const OAUTH_REDIRECT_PARAMS = {
  code: 'code',
  error: 'error',
  errorDescription: 'error_description',
  errorCode: 'error_code',
} as const;

/**
 * Supabase error codes after which a guest signs in to Google normally instead of linking it:
 * the server has manual linking turned off, or the Google account already has its own account.
 */
export const LINK_ERROR_CODES = {
  linkingDisabled: 'manual_linking_disabled',
  identityTaken: 'identity_already_exists',
  /** Its email belongs to an account that has no Google sign-in yet. */
  emailTaken: 'email_exists',
} as const;

/** `expo-web-browser`'s code on web when the browser refuses to open the sign-in window. */
export const POPUP_BLOCKED_CODE = 'ERR_WEB_BROWSER_BLOCKED';
