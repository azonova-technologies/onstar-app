import { PostgrestError } from '@supabase/supabase-js';

import { fetchPreferences, isGenreId, isLanguageId, parseIdList, profilePreferencesQueryKey } from '@/lib/profile-preferences';

const mockQuery = {
  select: jest.fn(),
  eq: jest.fn(),
  single: jest.fn(),
};

const mockFrom = jest.fn();

jest.mock('@/lib/supabase', () => ({ supabase: { from: (table: string) => mockFrom(table) } }));

describe('parseIdList', () => {
  it('keeps known ids and drops unknown or non-string values', () => {
    expect(parseIdList(['romance', 'zombie', 42, 'crime'], isGenreId)).toEqual(['romance', 'crime']);
    expect(parseIdList(['hindi', 'klingon'], isLanguageId)).toEqual(['hindi']);
  });

  it('treats a missing column as nothing picked', () => {
    expect(parseIdList(null, isGenreId)).toEqual([]);
    expect(parseIdList(undefined, isLanguageId)).toEqual([]);
  });
});

describe('fetchPreferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.select.mockReturnValue(mockQuery);
    mockQuery.eq.mockReturnValue(mockQuery);
    mockFrom.mockReturnValue(mockQuery);
  });

  it('reads and validates the user’s genres and languages', async () => {
    mockQuery.single.mockResolvedValue({ data: { genres: ['romance', 'old-genre'], languages: ['tamil'] }, error: null });

    await expect(fetchPreferences('user-1')).resolves.toEqual({ genres: ['romance'], languages: ['tamil'] });
    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(mockQuery.select).toHaveBeenCalledWith('genres, languages');
    expect(mockQuery.eq).toHaveBeenCalledWith('id', 'user-1');
  });

  it('throws the Supabase error', async () => {
    mockQuery.single.mockResolvedValue({
      data: null,
      error: new PostgrestError({ message: 'permission denied', code: '42501', details: '', hint: '' }),
    });

    await expect(fetchPreferences('user-1')).rejects.toThrow('permission denied');
  });
});

describe('profilePreferencesQueryKey', () => {
  it('is scoped per user', () => {
    expect(profilePreferencesQueryKey('a')).not.toEqual(profilePreferencesQueryKey('b'));
  });
});
