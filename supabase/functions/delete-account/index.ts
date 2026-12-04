// Feature 6.5 Delete account: deletes the caller's account (Edge Function `delete-account`).
//
// Called by the app with `supabase.functions.invoke('delete-account')`, which sends the user's
// token. Deploy WITH JWT verification (the default; `verify_jwt = true` in supabase/config.toml):
// the platform checks the token's signature first, and `getClaims` reads it again here.
//
// Uses the project's default secrets SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (legacy keys), or
// SUPABASE_SECRET_KEYS (new keys). Revoking Apple access also needs the APPLE_* secrets (./apple.ts);
// without them accounts are still deleted.
//
// All the rules live in ./core.ts (tested in Jest). Runs on Deno (Supabase Edge Runtime); left out of
// the app's tsconfig.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { appleConfigFrom, appleRequestFrom, revokeAppleAccess } from './apple.ts';
import {
  AVATAR_BUCKET,
  bearerToken,
  CORS_HEADERS,
  deleteAccount,
  failure,
  responseParts,
  serviceKeyFrom,
  type DeleteResult,
} from './core.ts';

function reply(result: DeleteResult): Response {
  const { status, headers, body } = responseParts(result);
  return new Response(body, { status, headers });
}

Deno.serve(async (request: Request) => {
  // The browser asks first (web app, 6.5-O).
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (request.method !== 'POST') return reply(failure(405, 'method_not_allowed'));

  const url = Deno.env.get('SUPABASE_URL');
  const key = serviceKeyFrom({
    serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    secretKeys: Deno.env.get('SUPABASE_SECRET_KEYS'),
  });
  if (!url || !key) {
    console.error('delete-account: SUPABASE_URL or the service key is missing');
    return reply(failure(500, 'not_configured'));
  }

  const token = bearerToken(request.headers.get('Authorization'));
  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const avatars = admin.storage.from(AVATAR_BUCKET);
  const apple = appleRequestFrom(await request.json().catch(() => null));
  const log = (message: string, detail?: Record<string, unknown>) => console.error(message, JSON.stringify(detail ?? {}));

  const result = await deleteAccount({
    readClaims: async () => {
      if (!token) return { claims: null, error: null };
      const { data, error } = await admin.auth.getClaims(token);
      return { claims: data?.claims ?? null, error };
    },
    listAvatars: (prefix, offset, limit) =>
      avatars.list(prefix, { limit, offset, sortBy: { column: 'name', order: 'asc' } }),
    removeAvatars: (paths) => avatars.remove(paths),
    deleteUser: (userId) => admin.auth.admin.deleteUser(userId),
    revokeApple: apple
      ? () =>
          revokeAppleAccess(
            {
              config: appleConfigFrom({
                teamId: Deno.env.get('APPLE_TEAM_ID'),
                keyId: Deno.env.get('APPLE_KEY_ID'),
                privateKey: Deno.env.get('APPLE_PRIVATE_KEY'),
                clientIds: Deno.env.get('APPLE_CLIENT_IDS'),
              }),
              fetch,
              now: () => Math.floor(Date.now() / 1000),
              log,
            },
            apple,
          )
      : undefined,
    log,
  });

  return reply(result);
});
