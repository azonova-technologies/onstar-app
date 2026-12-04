import { parseOAuthRedirect } from '@/lib/oauth-redirect';

describe('parseOAuthRedirect', () => {
  it('reads the PKCE code from a custom-scheme URL', () => {
    expect(parseOAuthRedirect('onstar://auth/callback?code=abc123')).toEqual({ code: 'abc123', error: null, errorCode: null });
  });

  it('reads the code from an Expo Go URL', () => {
    expect(parseOAuthRedirect('exp://192.168.1.5:8081/--/auth/callback?code=xyz')).toEqual({
      code: 'xyz',
      error: null, errorCode: null,
    });
  });

  it('prefers the human-readable error description', () => {
    expect(
      parseOAuthRedirect('http://localhost:8081/auth/callback?error=access_denied&error_description=User+denied'),
    ).toEqual({ code: null, error: 'User denied', errorCode: null });
  });

  it('reads an error from the URL fragment', () => {
    expect(parseOAuthRedirect('onstar://auth/callback#error=server_error')).toEqual({
      code: null,
      error: 'server_error', errorCode: null,
    });
  });

  it('returns nulls when the URL has no params', () => {
    expect(parseOAuthRedirect('onstar://auth/callback')).toEqual({ code: null, error: null, errorCode: null });
  });

  it('reads the Supabase error code', () => {
    expect(
      parseOAuthRedirect('onstar://auth/callback?error=server_error&error_code=identity_already_exists#error=server_error'),
    ).toEqual({ code: null, error: 'server_error', errorCode: 'identity_already_exists' });
  });
});
