// Sign in with Apple: revoking the app's access when an account is deleted (App Store 5.1.1(v)).
//
// No Deno code here, so the app's Jest suite tests it. The app sends a fresh one-time authorization
// code; we trade it for a token and revoke that token, so no Apple token is ever stored.
//
// Needs these secrets: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the .p8 file's contents) and
// APPLE_CLIENT_IDS (the allowed bundle IDs, comma-separated).
//
// Logs carry the step, HTTP status and Apple's error name only: never a code, token or key.

export const APPLE_TOKEN_URL = 'https://appleid.apple.com/auth/token';
export const APPLE_REVOKE_URL = 'https://appleid.apple.com/auth/revoke';
const APPLE_AUDIENCE = 'https://appleid.apple.com';
/** The client secret is used at once, so it lives only minutes (Apple allows up to six months). */
const SECRET_LIFETIME_SECONDS = 300;
const REQUEST_TIMEOUT_MS = 10_000;

export type AppleConfig = { teamId: string; keyId: string; privateKey: string; clientIds: string[] };

export type AppleRevocationRequest = { authorizationCode: string; clientId: string };

export type AppleDeps = {
  config: AppleConfig | null;
  fetch: typeof fetch;
  /** Epoch seconds. */
  now: () => number;
  log: (message: string, detail?: Record<string, unknown>) => void;
};

export function appleConfigFrom(env: {
  teamId?: string | null;
  keyId?: string | null;
  privateKey?: string | null;
  clientIds?: string | null;
}): AppleConfig | null {
  const clientIds = (env.clientIds ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  if (!env.teamId || !env.keyId || !env.privateKey || clientIds.length === 0) return null;
  return { teamId: env.teamId, keyId: env.keyId, privateKey: env.privateKey, clientIds };
}

/** `{ apple: { authorizationCode, clientId } }` from the request body, or null. */
export function appleRequestFrom(body: unknown): AppleRevocationRequest | null {
  const apple = (body as { apple?: { authorizationCode?: unknown; clientId?: unknown } } | null)?.apple;
  const { authorizationCode, clientId } = apple ?? {};
  if (typeof authorizationCode !== 'string' || typeof clientId !== 'string' || !authorizationCode || !clientId) return null;
  return { authorizationCode, clientId };
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function jsonPart(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

/** The DER bytes inside a PEM file. Secrets pasted on one line keep literal `\n`, so those go too. */
function pemBytes(pem: string) {
  const base64 = pem.replace(/\\n/g, '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** The ES256 JWT Apple accepts as `client_secret`. */
export async function clientSecret(config: AppleConfig, clientId: string, now: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemBytes(config.privateKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const unsigned = `${jsonPart({ alg: 'ES256', kid: config.keyId })}.${jsonPart({
    iss: config.teamId,
    iat: now,
    exp: now + SECRET_LIFETIME_SECONDS,
    aud: APPLE_AUDIENCE,
    sub: clientId,
  })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
}

async function post(deps: AppleDeps, url: string, form: Record<string, string>) {
  return deps.fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

async function errorName(response: { json: () => Promise<unknown> }): Promise<string | undefined> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === 'string' ? body.error : undefined;
}

/** True once Apple confirms the revocation. Never throws: the account is deleted either way. */
export async function revokeAppleAccess(deps: AppleDeps, request: AppleRevocationRequest): Promise<boolean> {
  const { config } = deps;
  if (!config) {
    deps.log('delete-account: Apple revocation skipped, secrets are not set');
    return false;
  }
  if (!config.clientIds.includes(request.clientId)) {
    deps.log('delete-account: Apple revocation skipped, unknown client id');
    return false;
  }
  try {
    const client = { client_id: request.clientId, client_secret: await clientSecret(config, request.clientId, deps.now()) };
    const exchange = await post(deps, APPLE_TOKEN_URL, {
      ...client,
      code: request.authorizationCode,
      grant_type: 'authorization_code',
    });
    if (!exchange.ok) {
      deps.log('delete-account: Apple refused the code', { status: exchange.status, error: await errorName(exchange) });
      return false;
    }
    const tokens = (await exchange.json()) as { refresh_token?: unknown; access_token?: unknown };
    const hint = typeof tokens.refresh_token === 'string' ? 'refresh_token' : 'access_token';
    const token = tokens[hint];
    if (typeof token !== 'string') {
      deps.log('delete-account: Apple returned no token');
      return false;
    }
    const revoke = await post(deps, APPLE_REVOKE_URL, { ...client, token, token_type_hint: hint });
    if (!revoke.ok) {
      deps.log('delete-account: Apple revocation failed', { status: revoke.status, error: await errorName(revoke) });
      return false;
    }
    return true;
  } catch (error) {
    deps.log('delete-account: Apple revocation threw', { name: error instanceof Error ? error.name : 'unknown' });
    return false;
  }
}
