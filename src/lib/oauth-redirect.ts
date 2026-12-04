import { OAUTH_REDIRECT_PARAMS } from '@/constants/auth';
import type { OAuthRedirectParams } from '@/types/auth';

/**
 * Reads `code` / `error` / `error_code` from the URL Supabase redirects back to. Supabase may put errors in
 * the query or the fragment, so both are checked. String-based on purpose: custom schemes
 * (`onstar://`, `exp://`) don't parse consistently with `new URL()` across platforms.
 */
export function parseOAuthRedirect(url: string): OAuthRedirectParams {
  const [beforeHash, fragment = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query);
  const fragmentParams = new URLSearchParams(fragment);

  const read = (key: string) => params.get(key) ?? fragmentParams.get(key);

  return {
    code: read(OAUTH_REDIRECT_PARAMS.code),
    error: read(OAUTH_REDIRECT_PARAMS.errorDescription) ?? read(OAUTH_REDIRECT_PARAMS.error),
    errorCode: read(OAUTH_REDIRECT_PARAMS.errorCode),
  };
}
