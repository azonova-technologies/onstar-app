import { describe, expect, it } from 'vitest';

import { accessDecision, noticeText, oauthErrorFrom } from './access-rules';

const base = { configured: true, ready: true, hasSession: true } as const;

describe('accessDecision', () => {
  it('sends anyone without a session to sign-in', () => {
    expect(accessDecision({ ...base, hasSession: false, check: 'pending' })).toBe('login');
    expect(accessDecision({ ...base, configured: false, check: 'admin' })).toBe('login');
  });
  it('shows nothing while the session or the allowlist check is unknown', () => {
    expect(accessDecision({ ...base, ready: false, hasSession: false, check: 'pending' })).toBe('wait');
    expect(accessDecision({ ...base, check: 'pending' })).toBe('wait');
  });
  it('lets only allowlisted admins in', () => {
    expect(accessDecision({ ...base, check: 'admin' })).toBe('allow');
    expect(accessDecision({ ...base, check: 'not_admin' })).toBe('deny');
  });
  it('never lets a failed check through', () => {
    expect(accessDecision({ ...base, check: 'error' })).toBe('error');
  });
});

describe('sign-in notices', () => {
  it('names the account that was refused', () => {
    expect(noticeText({ kind: 'no_access', email: 'someone@gmail.com' })).toContain('someone@gmail.com');
    expect(noticeText({ kind: 'no_access', email: null })).toContain('That account');
    expect(noticeText({ kind: 'signed_out' })).toContain('signed out');
  });
  it('reads the Google / Supabase error from the redirect', () => {
    expect(oauthErrorFrom('?error=access_denied&error_description=User+cancelled', '')).toBe('User cancelled');
    expect(oauthErrorFrom('', '#error=server_error')).toBe('server_error');
    expect(oauthErrorFrom('?error_description=a%2Bb+c', '')).toBe('a+b c');
    expect(oauthErrorFrom('', '#access_token=abc')).toBeNull();
    expect(oauthErrorFrom('', '')).toBeNull();
  });
});
