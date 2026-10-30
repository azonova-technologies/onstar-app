/**
 * A small in-memory Supabase for Edit profile tests (6.3): one `profiles` row, the `avatars`
 * bucket, and a log of calls in order. Use inside `jest.mock('@/lib/supabase', …)` via `require`.
 */
export const FAKE_SUPABASE_URL = 'https://demo.supabase.co';
export const FAKE_PUBLIC_PREFIX = `${FAKE_SUPABASE_URL}/storage/v1/object/public/avatars/`;

type Row = { display_name: string | null; contact_email: string | null; avatar_url: string | null };

export function createProfileSupabaseFake() {
  const state = {
    row: { display_name: null, contact_email: null, avatar_url: null } as Row,
    files: new Set<string>(),
    /** Calls in order: 'select', 'update {…}', 'upload path', 'remove path'. */
    calls: [] as string[],
    uploads: [] as { path: string; body: unknown; options: unknown }[],
    failSelect: false,
    failUpdate: false,
    failUpload: false,
    /** Holds the update until `release()`, to see the Saving state. */
    holdUpdate: false,
    /** Holds the read until `release()`, to see the loading state. */
    holdSelect: false,
    release: () => {},
  };

  const reset = () => {
    state.row = { display_name: null, contact_email: null, avatar_url: null };
    state.files = new Set();
    state.calls = [];
    state.uploads = [];
    state.failSelect = false;
    state.failUpdate = false;
    state.failUpload = false;
    state.holdUpdate = false;
    state.holdSelect = false;
  };

  const query = () => {
    let patch: Partial<Row> | null = null;
    const chain = {
      select: () => chain,
      update: (next: Partial<Row>) => {
        patch = next;
        return chain;
      },
      eq: () => chain,
      single: async () => {
        if (patch) {
          state.calls.push(`update ${JSON.stringify(patch)}`);
          if (state.holdUpdate) await new Promise<void>((resolve) => (state.release = resolve));
          if (state.failUpdate) return { data: null, error: new Error('update failed') };
          Object.assign(state.row, patch);
          return { data: { ...state.row }, error: null };
        }
        state.calls.push('select');
        if (state.holdSelect) await new Promise<void>((resolve) => (state.release = resolve));
        if (state.failSelect) return { data: null, error: new Error('select failed') };
        return { data: { ...state.row }, error: null };
      },
    };
    return chain;
  };

  const bucket = {
    upload: async (path: string, body: unknown, options: unknown) => {
      state.calls.push(`upload ${path}`);
      state.uploads.push({ path, body, options });
      if (state.failUpload) return { data: null, error: new Error('upload failed') };
      state.files.add(path);
      return { data: { path }, error: null };
    },
    getPublicUrl: (path: string) => ({ data: { publicUrl: `${FAKE_PUBLIC_PREFIX}${path}` } }),
    remove: async (paths: string[]) => {
      state.calls.push(`remove ${paths.join(',')}`);
      paths.forEach((path) => state.files.delete(path));
      return { data: [], error: null };
    },
  };

  const supabase = {
    from: () => query(),
    storage: { from: () => bucket },
    auth: {},
  };

  return { supabase, state, reset };
}
