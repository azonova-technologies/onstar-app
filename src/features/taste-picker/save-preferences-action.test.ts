import { AuthError, PostgrestError, type Session, type User } from '@supabase/supabase-js';

import { savePreferences } from '@/features/taste-picker/save-preferences-action';
import { supabase } from '@/lib/supabase';
import type { TastePreferences } from '@/types/taste-picker';

const mockQuery = {
  update: jest.fn(),
  eq: jest.fn(),
  select: jest.fn(),
  single: jest.fn(),
};

const mockFrom = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn() },
    // Plain function so the builder chain needs no casts to the full PostgREST types.
    from: (table: string) => mockFrom(table),
  },
}));

const user: User = { id: 'user-1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-10-21T00:00:00Z' };
const session: Session = { access_token: 'access', refresh_token: 'refresh', expires_in: 3600, token_type: 'bearer', user };

const preferences: TastePreferences = { genres: ['romance', 'revenge', 'thriller'], languages: ['hindi', 'english'] };

const getSession = jest.mocked(supabase.auth.getSession);

/** Builds a PostgREST error the way the client returns it. */
function postgrestError(message: string, code: string) {
  return new PostgrestError({ message, code, details: '', hint: '' });
}

describe('savePreferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getSession.mockResolvedValue({ data: { session }, error: null });
    // Each builder step returns the same chain object, like supabase-js does.
    mockQuery.update.mockReturnValue(mockQuery);
    mockQuery.eq.mockReturnValue(mockQuery);
    mockQuery.select.mockReturnValue(mockQuery);
    mockQuery.single.mockResolvedValue({ data: { id: 'user-1' }, error: null });
    mockFrom.mockReturnValue(mockQuery);
  });

  it('updates the signed-in user’s profile row and returns what was saved', async () => {
    await expect(savePreferences(preferences)).resolves.toEqual({ userId: 'user-1', preferences });

    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(mockQuery.update).toHaveBeenCalledWith({
      genres: ['romance', 'revenge', 'thriller'],
      languages: ['hindi', 'english'],
    });
    expect(mockQuery.eq).toHaveBeenCalledWith('id', 'user-1');
    expect(mockQuery.select).toHaveBeenCalledWith('id');
    expect(mockQuery.single).toHaveBeenCalledTimes(1);
  });

  it('saves an empty language list as-is', async () => {
    await savePreferences({ genres: preferences.genres, languages: [] });

    expect(mockQuery.update).toHaveBeenCalledWith({ genres: preferences.genres, languages: [] });
  });

  it('throws the Supabase error when the update fails', async () => {
    mockQuery.single.mockResolvedValue({ data: null, error: postgrestError('column "genres" does not exist', '42703') });

    await expect(savePreferences(preferences)).rejects.toThrow('column "genres" does not exist');
  });

  it('throws when no profile row was updated (missing row or RLS)', async () => {
    mockQuery.single.mockResolvedValue({
      data: null,
      error: postgrestError('JSON object requested, multiple (or no) rows returned', 'PGRST116'),
    });

    await expect(savePreferences(preferences)).rejects.toThrow(/no\) rows/);
  });

  it('throws without touching the table when there is no session', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null });

    await expect(savePreferences(preferences)).rejects.toThrow(/No signed-in user/);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('throws when the session cannot be read', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: new AuthError('storage unavailable') });

    await expect(savePreferences(preferences)).rejects.toThrow('storage unavailable');
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
