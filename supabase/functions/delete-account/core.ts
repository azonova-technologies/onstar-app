// Feature 6.5 Delete account: the pure part of the `delete-account` Edge Function.
//
// No Deno or network code here, so the app's Jest suite tests it
// (src/features/delete-account/delete-account-function.test.ts). `index.ts` wires the real Supabase
// calls into `deleteAccount` (6.5-I, as 6.4-Z / N6).
//
// Steps: read the caller from their verified token (guests, i.e. anonymous users, may delete
// themselves too: App Store 5.1.1(v)) → remove every
// file under `avatars/{uid}/` → auth.admin.deleteUser(uid), which removes every table row through
// ON DELETE CASCADE (migration 20261101000000_account_deletion.sql). Storage goes first because
// files can't be removed with SQL, and a user who still owns files may be refused (6.5 Q7).
//
// An account that signed in with Apple also has the app's Apple access revoked (./apple.ts), after
// the user is deleted.
//
// Safe to repeat: a user who is already gone counts as deleted, so a retry after a lost answer
// still says ok. Logs carry the step and the error status / code only: never an email or user id.

export const AVATAR_BUCKET = 'avatars';
/** Storage `list` page size. */
export const LIST_PAGE_SIZE = 100;
/** Storage `remove` takes at most 1000 paths per call. */
export const REMOVE_CHUNK_SIZE = 1000;
/** Folders inside `avatars/{uid}/` (6.3 writes none; this only guards against surprises). */
export const MAX_FOLDER_DEPTH = 3;
/** Stops a broken listing from looping for ever (100 × 100 files is far more than 6.3 ever writes). */
export const MAX_LIST_PAGES = 100;

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export type DeleteErrorCode =
  | 'unauthorized'
  | 'method_not_allowed'
  | 'storage_failed'
  | 'delete_failed'
  | 'not_configured';

export type DeleteResult = { status: 200; body: { ok: true; appleRevoked?: boolean } } | { status: number; body: { error: DeleteErrorCode } };

export type ErrorLike = { status?: unknown; code?: unknown; message?: unknown; name?: unknown } | null | undefined;

export type Claims = { sub?: unknown; is_anonymous?: unknown } | null | undefined;

/** One entry of a Storage listing: files have an id, folders have `id: null`. */
export type StorageEntry = { name: string; id?: string | null };

export type DeleteAccountDeps = {
  /** The caller's verified claims (`auth.getClaims(token)`), or an error. */
  readClaims: () => Promise<{ claims: Claims; error: ErrorLike }>;
  listAvatars: (prefix: string, offset: number, limit: number) => Promise<{ data: StorageEntry[] | null; error: ErrorLike }>;
  removeAvatars: (paths: string[]) => Promise<{ error: ErrorLike }>;
  deleteUser: (userId: string) => Promise<{ error: ErrorLike }>;
  /** Present when the app sent an Apple code; resolves false when access couldn't be revoked. */
  revokeApple?: () => Promise<boolean>;
  log: (message: string, detail?: Record<string, unknown>) => void;
};

const OK: DeleteResult = { status: 200, body: { ok: true } };

export function failure(status: number, error: DeleteErrorCode): DeleteResult {
  return { status, body: { error } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The caller's user id from verified claims, or null. Must be a UUID: an empty or odd `sub` would
 * otherwise name the wrong Storage folder (`''` is the whole bucket).
 */
export function userIdFrom(claims: Claims): string | null {
  const sub = claims?.sub;
  return typeof sub === 'string' && UUID.test(sub) ? sub : null;
}

/** "This user doesn't exist (any more)": a repeat of a deletion that already happened. */
export function isUserNotFound(error: ErrorLike): boolean {
  if (!error) return false;
  if (error.code === 'user_not_found') return true;
  return typeof error.message === 'string' && /user not found|does not exist/i.test(error.message);
}

/** `Bearer <token>` → the token, else null. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? '');
  return match ? match[1] : null;
}

/**
 * The service key for the admin client. This project uses the legacy JWT keys, so
 * `SUPABASE_SERVICE_ROLE_KEY` first; otherwise the new `SUPABASE_SECRET_KEYS` JSON (its `default`
 * key, else the first one).
 */
export function serviceKeyFrom(env: { serviceRoleKey?: string | null; secretKeys?: string | null }): string | null {
  if (env.serviceRoleKey) return env.serviceRoleKey;
  if (!env.secretKeys) return null;
  try {
    const keys = JSON.parse(env.secretKeys) as Record<string, unknown>;
    const value = keys.default ?? Object.values(keys)[0];
    return typeof value === 'string' && value ? value : null;
  } catch {
    return null;
  }
}

/** What a log line may say about an error: its status and code, never its message (it can hold ids). */
export function errorDetail(error: ErrorLike): Record<string, unknown> {
  if (!error) return {};
  const detail: Record<string, unknown> = {};
  if (typeof error.status === 'number') detail.status = error.status;
  if (typeof error.code === 'string') detail.code = error.code;
  if (typeof error.name === 'string') detail.name = error.name;
  return detail;
}

/** Every file path under `{uid}/` (folders followed), or the first listing error. */
export async function collectAvatarPaths(
  deps: Pick<DeleteAccountDeps, 'listAvatars'>,
  userId: string,
): Promise<{ paths: string[]; error: ErrorLike }> {
  const paths: string[] = [];
  const walk = async (prefix: string, depth: number): Promise<ErrorLike> => {
    for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
      const { data, error } = await deps.listAvatars(prefix, page * LIST_PAGE_SIZE, LIST_PAGE_SIZE);
      if (error) return error;
      const entries = data ?? [];
      for (const entry of entries) {
        if (!entry.name || entry.name.includes('..')) continue;
        const path = `${prefix}/${entry.name}`;
        if (entry.id) paths.push(path);
        else if (depth < MAX_FOLDER_DEPTH) {
          const nested = await walk(path, depth + 1);
          if (nested) return nested;
        }
      }
      if (entries.length < LIST_PAGE_SIZE) return null;
    }
    return null;
  };
  const error = await walk(userId, 1);
  return { paths, error };
}

function thrown(error: unknown): ErrorLike {
  return error instanceof Error ? { name: error.name } : { name: 'unknown' };
}

/** The account is gone: now revoke Apple access, if asked. Its failure never undoes the answer. */
async function deleted(deps: DeleteAccountDeps): Promise<DeleteResult> {
  if (!deps.revokeApple) return OK;
  const appleRevoked = await deps.revokeApple().catch(() => false);
  return { status: 200, body: { ok: true, appleRevoked } };
}

/** The whole deletion (6.5-I). Never throws. */
export async function deleteAccount(deps: DeleteAccountDeps): Promise<DeleteResult> {
  let claims: Claims;
  try {
    const result = await deps.readClaims();
    if (result.error) {
      // Signed correctly (verify_jwt) but the user is gone: an earlier try already deleted it.
      if (isUserNotFound(result.error)) return deleted(deps);
      deps.log('delete-account: token refused', errorDetail(result.error));
      return failure(401, 'unauthorized');
    }
    claims = result.claims;
  } catch (error) {
    deps.log('delete-account: token check failed', errorDetail(thrown(error)));
    return failure(401, 'unauthorized');
  }

  const userId = userIdFrom(claims);
  if (!userId) return failure(401, 'unauthorized');

  try {
    const { paths, error } = await collectAvatarPaths(deps, userId);
    if (error) {
      deps.log('delete-account: listing photos failed', errorDetail(error));
      return failure(500, 'storage_failed');
    }
    for (let start = 0; start < paths.length; start += REMOVE_CHUNK_SIZE) {
      const { error: removeError } = await deps.removeAvatars(paths.slice(start, start + REMOVE_CHUNK_SIZE));
      if (removeError) {
        deps.log('delete-account: removing photos failed', errorDetail(removeError));
        return failure(500, 'storage_failed');
      }
    }
  } catch (error) {
    deps.log('delete-account: photos step threw', errorDetail(thrown(error)));
    return failure(500, 'storage_failed');
  }

  try {
    const { error } = await deps.deleteUser(userId);
    if (error && !isUserNotFound(error)) {
      deps.log('delete-account: deleting the user failed', errorDetail(error));
      return failure(500, 'delete_failed');
    }
  } catch (error) {
    deps.log('delete-account: deleting the user threw', errorDetail(thrown(error)));
    return failure(500, 'delete_failed');
  }

  return deleted(deps);
}

/** Status, headers and JSON body for a result (the Deno handler wraps it in a Response). */
export function responseParts(result: DeleteResult): { status: number; headers: Record<string, string>; body: string } {
  return {
    status: result.status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(result.body),
  };
}
