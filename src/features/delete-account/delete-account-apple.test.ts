/** @jest-environment node */
import {
  APPLE_REVOKE_URL,
  APPLE_TOKEN_URL,
  appleConfigFrom,
  appleRequestFrom,
  clientSecret,
  revokeAppleAccess,
  type AppleConfig,
} from '../../../supabase/functions/delete-account/apple';
import { deleteAccount, type DeleteAccountDeps } from '../../../supabase/functions/delete-account/core';

const REQUEST = { authorizationCode: 'one-time-code', clientId: 'com.onstartv.app.staging' };
const NOW = 1_800_000_000;
let config: AppleConfig;
let publicKey: CryptoKey;

// Node's `Buffer` isn't typed in the app's tsconfig, so these use the web helpers.
const fromBase64Url = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  publicKey = pair.publicKey;
  const exported = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const body = btoa(String.fromCharCode(...exported));
  config = {
    teamId: 'TEAM123456',
    keyId: 'KEY1234567',
    privateKey: `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`,
    clientIds: [REQUEST.clientId],
  };
});

const answer = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const decode = (part: string) => JSON.parse(new TextDecoder().decode(fromBase64Url(part)));

function setup(...responses: Response[]) {
  const fetch = jest.fn<Promise<Response>, [string, RequestInit]>();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  const log = jest.fn();
  return { fetch, log, deps: { config, fetch: fetch as unknown as typeof globalThis.fetch, now: () => NOW, log } };
}

describe('Apple revocation', () => {
  it('reads the configuration only when every secret is there', () => {
    const env = { teamId: 't', keyId: 'k', privateKey: 'p', clientIds: ' a , b ' };
    expect(appleConfigFrom(env)?.clientIds).toEqual(['a', 'b']);
    for (const key of Object.keys(env)) expect(appleConfigFrom({ ...env, [key]: '' })).toBeNull();
  });

  it('accepts only a complete request body', () => {
    expect(appleRequestFrom({ apple: REQUEST })).toEqual(REQUEST);
    for (const body of [null, {}, { apple: {} }, { apple: { ...REQUEST, authorizationCode: '' } }]) {
      expect(appleRequestFrom(body)).toBeNull();
    }
  });

  it('signs a client secret Apple can verify, also from a key pasted on one line', async () => {
    const oneLine = { ...config, privateKey: config.privateKey.replace(/\n/g, '\\n') };
    const [header, claims, signature] = (await clientSecret(oneLine, REQUEST.clientId, NOW)).split('.');

    expect(decode(header)).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
    expect(decode(claims)).toEqual({
      iss: 'TEAM123456',
      iat: NOW,
      exp: NOW + 300,
      aud: 'https://appleid.apple.com',
      sub: REQUEST.clientId,
    });
    await expect(
      crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        publicKey,
        fromBase64Url(signature),
        new TextEncoder().encode(`${header}.${claims}`),
      ),
    ).resolves.toBe(true);
  });

  it('trades the code for a refresh token and revokes it', async () => {
    const { deps, fetch } = setup(answer(200, { refresh_token: 'refresh', access_token: 'access' }), answer(200));

    await expect(revokeAppleAccess(deps, REQUEST)).resolves.toBe(true);

    const [[tokenUrl, exchange], [revokeUrl, revoke]] = fetch.mock.calls;
    expect(tokenUrl).toBe(APPLE_TOKEN_URL);
    expect(Object.fromEntries(new URLSearchParams(exchange.body as string))).toMatchObject({
      client_id: REQUEST.clientId,
      code: 'one-time-code',
      grant_type: 'authorization_code',
    });
    expect(revokeUrl).toBe(APPLE_REVOKE_URL);
    expect(Object.fromEntries(new URLSearchParams(revoke.body as string))).toMatchObject({
      token: 'refresh',
      token_type_hint: 'refresh_token',
    });
  });

  it.each([
    ['the code is refused', [answer(400, { error: 'invalid_grant' })]],
    ['no token comes back', [answer(200, {})]],
    ['revoking fails', [answer(200, { access_token: 'access' }), answer(400, { error: 'invalid_client' })]],
    ['the network fails', []],
  ])('answers false, without logging secrets, when %s', async (_case, responses) => {
    const { deps, fetch, log } = setup(...responses);
    fetch.mockRejectedValue(new Error('network one-time-code'));

    await expect(revokeAppleAccess(deps, REQUEST)).resolves.toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/one-time-code|access"|PRIVATE/);
  });

  it('calls nobody without secrets or for an unknown app', async () => {
    const { deps, fetch } = setup();

    await expect(revokeAppleAccess({ ...deps, config: null }, REQUEST)).resolves.toBe(false);
    await expect(revokeAppleAccess(deps, { ...REQUEST, clientId: 'com.example.other' })).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('deleteAccount with Apple', () => {
  const deps = (overrides: Partial<DeleteAccountDeps>): DeleteAccountDeps => ({
    readClaims: async () => ({ claims: { sub: '11111111-1111-1111-1111-111111111111' }, error: null }),
    listAvatars: async () => ({ data: [], error: null }),
    removeAvatars: async () => ({ error: null }),
    deleteUser: async () => ({ error: null }),
    log: () => undefined,
    ...overrides,
  });

  it('revokes after deleting and says how it went', async () => {
    const steps: string[] = [];
    const result = await deleteAccount(
      deps({
        deleteUser: async () => (steps.push('delete'), { error: null }),
        revokeApple: async () => (steps.push('revoke'), true),
      }),
    );

    expect(steps).toEqual(['delete', 'revoke']);
    expect(result).toEqual({ status: 200, body: { ok: true, appleRevoked: true } });
  });

  it('still reports the deletion when revoking throws', async () => {
    const revokeApple = async () => Promise.reject(new Error('boom'));

    await expect(deleteAccount(deps({ revokeApple }))).resolves.toEqual({ status: 200, body: { ok: true, appleRevoked: false } });
  });

  it('revokes nothing when the account was not deleted', async () => {
    const revokeApple = jest.fn(async () => true);
    const result = await deleteAccount(deps({ revokeApple, deleteUser: async () => ({ error: { status: 500 } }) }));

    expect(result.status).toBe(500);
    expect(revokeApple).not.toHaveBeenCalled();
  });
});
