import {
  bearerToken,
  collectAvatarPaths,
  CORS_HEADERS,
  deleteAccount,
  errorDetail,
  isUserNotFound,
  LIST_PAGE_SIZE,
  REMOVE_CHUNK_SIZE,
  responseParts,
  serviceKeyFrom,
  userIdFrom,
  type DeleteAccountDeps,
  type StorageEntry,
} from '../../../supabase/functions/delete-account/core';

const UID = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const EMAIL = 'priya.sharma@gmail.com';

/** An in-memory bucket and auth: `folders[prefix]` lists that prefix. */
function fakes(options: { folders?: Record<string, StorageEntry[]>; claims?: object | null; claimsError?: object | null } = {}) {
  const folders = options.folders ?? { [UID]: [{ name: '1730000000000.jpg', id: 'f1' }] };
  const calls: string[] = [];
  const logs: { message: string; detail?: Record<string, unknown> }[] = [];
  const removed: string[][] = [];
  const deps: DeleteAccountDeps = {
    readClaims: jest.fn(async () => ({
      claims: options.claims === undefined ? { sub: UID, is_anonymous: false, email: EMAIL } : options.claims,
      error: options.claimsError ?? null,
    })),
    listAvatars: jest.fn(async (prefix: string, offset: number, limit: number) => {
      calls.push(`list ${prefix} ${offset}`);
      return { data: (folders[prefix] ?? []).slice(offset, offset + limit), error: null };
    }),
    removeAvatars: jest.fn(async (paths: string[]) => {
      calls.push(`remove ${paths.length}`);
      removed.push(paths);
      return { error: null };
    }),
    deleteUser: jest.fn(async (userId: string) => {
      calls.push(`deleteUser ${userId === UID ? 'uid' : 'other'}`);
      return { error: null };
    }),
    log: (message, detail) => logs.push({ message, detail }),
  };
  return { deps, calls, logs, removed };
}

const files = (count: number): StorageEntry[] =>
  Array.from({ length: count }, (_, index) => ({ name: `${index}.jpg`, id: `f${index}` }));

describe('delete-account Edge Function (6.5-I)', () => {
  it('removes the photos first, then the user; answers ok', async () => {
    const { deps, calls, removed } = fakes();
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 200, body: { ok: true } });
    expect(calls).toEqual([`list ${UID} 0`, 'remove 1', 'deleteUser uid']);
    expect(removed[0]).toEqual([`${UID}/1730000000000.jpg`]);
  });

  it('no photos is fine', async () => {
    const { deps, calls } = fakes({ folders: {} });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 200, body: { ok: true } });
    expect(calls).toEqual([`list ${UID} 0`, 'deleteUser uid']);
  });

  it('pages through the folder and removes in chunks of 1000', async () => {
    const count = REMOVE_CHUNK_SIZE + 150;
    const { deps, calls, removed } = fakes({ folders: { [UID]: files(count) } });
    await expect(deleteAccount(deps)).resolves.toMatchObject({ status: 200 });
    const lists = calls.filter((call) => call.startsWith('list'));
    expect(lists).toHaveLength(Math.ceil(count / LIST_PAGE_SIZE) + (count % LIST_PAGE_SIZE === 0 ? 1 : 0));
    expect(removed.map((chunk) => chunk.length)).toEqual([REMOVE_CHUNK_SIZE, 150]);
    expect(new Set(removed.flat()).size).toBe(count);
  });

  it('follows folders inside the user’s folder, never outside it', async () => {
    const { deps, removed } = fakes({
      folders: {
        [UID]: [{ name: 'a.jpg', id: '1' }, { name: 'old', id: null }, { name: '..', id: null }],
        [`${UID}/old`]: [{ name: 'b.jpg', id: '2' }],
      },
    });
    await deleteAccount(deps);
    expect(removed.flat()).toEqual([`${UID}/a.jpg`, `${UID}/old/b.jpg`]);
  });

  it('guests (anonymous users) are refused with 403, nothing touched', async () => {
    const { deps, calls } = fakes({ claims: { sub: UID, is_anonymous: true } });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 403, body: { error: 'anonymous' } });
    expect(calls).toEqual([]);
  });

  it.each([
    ['no token', null],
    ['no sub', { is_anonymous: false }],
    ['an empty sub (would be the whole bucket)', { sub: '' }],
    ['a sub that is not a UUID', { sub: '../other' }],
    ['the anon key', { role: 'anon' }],
  ])('%s → 401, nothing touched', async (_label, claims) => {
    const { deps, calls } = fakes({ claims });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 401, body: { error: 'unauthorized' } });
    expect(calls).toEqual([]);
  });

  it('a refused token → 401', async () => {
    const { deps, calls } = fakes({ claims: null, claimsError: { status: 401, code: 'bad_jwt', message: 'invalid JWT' } });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 401, body: { error: 'unauthorized' } });
    expect(calls).toEqual([]);
  });

  it('a retry after the user is gone says ok (idempotent)', async () => {
    const gone = fakes({ claims: null, claimsError: { status: 403, code: 'user_not_found', message: 'User not found' } });
    await expect(deleteAccount(gone.deps)).resolves.toEqual({ status: 200, body: { ok: true } });

    const raced = fakes();
    jest.mocked(raced.deps.deleteUser).mockResolvedValue({ error: { status: 404, code: 'user_not_found' } });
    await expect(deleteAccount(raced.deps)).resolves.toEqual({ status: 200, body: { ok: true } });
  });

  it('a listing failure stops before anything is removed', async () => {
    const { deps, calls } = fakes();
    jest.mocked(deps.listAvatars).mockResolvedValue({ data: null, error: { status: 500, message: 'x' } });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 500, body: { error: 'storage_failed' } });
    expect(calls).toEqual([]);
    expect(deps.deleteUser).not.toHaveBeenCalled();
  });

  it('a remove failure stops before the user is deleted', async () => {
    const { deps } = fakes();
    jest.mocked(deps.removeAvatars).mockResolvedValue({ error: { status: 400, message: 'x' } });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 500, body: { error: 'storage_failed' } });
    expect(deps.deleteUser).not.toHaveBeenCalled();
  });

  it('a user delete failure → 500 delete_failed', async () => {
    const { deps } = fakes();
    jest.mocked(deps.deleteUser).mockResolvedValue({ error: { status: 500, code: 'unexpected_failure', message: 'x' } });
    await expect(deleteAccount(deps)).resolves.toEqual({ status: 500, body: { error: 'delete_failed' } });
  });

  it('never throws: a thrown step becomes its error code', async () => {
    const claims = fakes();
    jest.mocked(claims.deps.readClaims).mockRejectedValue(new Error('boom'));
    await expect(deleteAccount(claims.deps)).resolves.toMatchObject({ status: 401 });

    const storage = fakes();
    jest.mocked(storage.deps.listAvatars).mockRejectedValue(new Error('boom'));
    await expect(deleteAccount(storage.deps)).resolves.toMatchObject({ status: 500, body: { error: 'storage_failed' } });

    const user = fakes();
    jest.mocked(user.deps.deleteUser).mockRejectedValue(new Error('boom'));
    await expect(deleteAccount(user.deps)).resolves.toMatchObject({ status: 500, body: { error: 'delete_failed' } });
  });

  it('logs never hold the user id or the email, only the step and status / code', async () => {
    const { deps, logs } = fakes();
    jest.mocked(deps.deleteUser).mockResolvedValue({
      error: { status: 500, code: 'unexpected_failure', message: `could not delete ${UID} (${EMAIL})` },
    });
    await deleteAccount(deps);
    expect(logs).toHaveLength(1);
    const text = JSON.stringify(logs);
    expect(text).not.toContain(UID);
    expect(text).not.toContain(EMAIL);
    expect(logs[0]?.detail).toEqual({ status: 500, code: 'unexpected_failure' });
  });

  describe('helpers', () => {
    it('userIdFrom accepts only a UUID', () => {
      expect(userIdFrom({ sub: UID })).toBe(UID);
      expect(userIdFrom({ sub: UID.toUpperCase() })).toBe(UID.toUpperCase());
      expect(userIdFrom({ sub: 'abc' })).toBeNull();
      expect(userIdFrom({ sub: 42 })).toBeNull();
      expect(userIdFrom(null)).toBeNull();
    });

    it('isUserNotFound', () => {
      expect(isUserNotFound({ code: 'user_not_found' })).toBe(true);
      expect(isUserNotFound({ message: 'User not found' })).toBe(true);
      expect(isUserNotFound({ message: 'User from sub claim in JWT does not exist' })).toBe(true);
      expect(isUserNotFound({ status: 500, message: 'Database error deleting user' })).toBe(false);
      expect(isUserNotFound(null)).toBe(false);
    });

    it('bearerToken', () => {
      expect(bearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
      expect(bearerToken('bearer   x')).toBe('x');
      expect(bearerToken('Basic x')).toBeNull();
      expect(bearerToken('Bearer ')).toBeNull();
      expect(bearerToken(null)).toBeNull();
    });

    it('serviceKeyFrom: legacy key first, else the new default secret key', () => {
      expect(serviceKeyFrom({ serviceRoleKey: 'legacy', secretKeys: '{"default":"sb_secret_x"}' })).toBe('legacy');
      expect(serviceKeyFrom({ secretKeys: '{"default":"sb_secret_x"}' })).toBe('sb_secret_x');
      expect(serviceKeyFrom({ secretKeys: '{"ops":"sb_secret_y"}' })).toBe('sb_secret_y');
      expect(serviceKeyFrom({ secretKeys: 'not json' })).toBeNull();
      expect(serviceKeyFrom({})).toBeNull();
    });

    it('errorDetail keeps status, code and name only', () => {
      expect(errorDetail({ status: 400, code: 'x', name: 'StorageError', message: 'secret' })).toEqual({
        status: 400,
        code: 'x',
        name: 'StorageError',
      });
      expect(errorDetail(null)).toEqual({});
    });

    it('collectAvatarPaths stops at the first error', async () => {
      const { deps } = fakes();
      jest.mocked(deps.listAvatars).mockResolvedValueOnce({ data: null, error: { status: 403 } });
      await expect(collectAvatarPaths(deps, UID)).resolves.toEqual({ paths: [], error: { status: 403 } });
    });

    it('responses are JSON with CORS headers, for the web app (6.5-S)', () => {
      expect(responseParts({ status: 200, body: { ok: true } })).toEqual({
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: '{"ok":true}',
      });
      expect(CORS_HEADERS['Access-Control-Allow-Headers']).toContain('authorization');
      expect(CORS_HEADERS['Access-Control-Allow-Methods']).toContain('POST');
    });
  });
});
