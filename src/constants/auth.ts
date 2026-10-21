/** OAuth redirect path (no leading slash — `makeRedirectUri` adds the separator). Must match `ROUTES.authCallback`. */
export const AUTH_CALLBACK_PATH = 'auth/callback';

export const OAUTH_PROVIDER = 'google';

/** Query / fragment keys Supabase puts on the redirect URL. */
export const OAUTH_REDIRECT_PARAMS = {
  code: 'code',
  error: 'error',
  errorDescription: 'error_description',
} as const;
