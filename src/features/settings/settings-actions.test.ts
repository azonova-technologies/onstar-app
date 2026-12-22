import { PostgrestError, type Session, type User } from '@supabase/supabase-js';

import { SETTINGS_DEFAULTS } from '@/constants/settings';
import { fetchProfileSettings, logOut, saveProfileSetting } from '@/features/settings/settings-actions';
import { saveLanguagePreferences } from '@/features/taste-picker/save-preferences-action';
import { setSyncHandler } from '@/features/sync/sync-notify';
import { supabase } from '@/lib/supabase';

const mockQuery = { select: jest.fn(), update: jest.fn(), eq: jest.fn(), single: jest.fn() };
const mockFrom = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn(), signOut: jest.fn() },
    from: (table: string) => mockFrom(table),
  },
}));

const user: User = { id: 'user-1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-10-29T00:00:00Z' };
const session: Session = { access_token: 'a', refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user };
const getSession = jest.mocked(supabase.auth.getSession);
const signOut = jest.mocked(supabase.auth.signOut);

const missingColumn = () =>
  new PostgrestError({ message: 'column profiles.autoplay_next does not exist', code: '42703', details: '', hint: '' });

describe('settings actions (6.2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getSession.mockResolvedValue({ data: { session }, error: null });
    mockQuery.select.mockReturnValue(mockQuery);
    mockQuery.update.mockReturnValue(mockQuery);
    mockQuery.eq.mockReturnValue(mockQuery);
    mockQuery.single.mockResolvedValue({ data: { id: 'user-1' }, error: null });
    mockFrom.mockReturnValue(mockQuery);
  });

  it('reads the five settings columns of the viewer’s row', async () => {
    mockQuery.single.mockResolvedValueOnce({
      data: { autoplay_next: false, video_quality: '720p', data_saver: true, notify_new_episodes: true, notify_rewards: false },
      error: null,
    });

    await expect(fetchProfileSettings('user-1')).resolves.toEqual({
      autoplayNext: false,
      videoQuality: '720p',
      dataSaver: true,
      notifyNewEpisodes: true,
      notifyRewards: false,
    });
    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(mockQuery.select).toHaveBeenCalledWith('autoplay_next, video_quality, data_saver, notify_new_episodes, notify_rewards');
    expect(mockQuery.eq).toHaveBeenCalledWith('id', 'user-1');
  });

  it('a read error is thrown (the screen keeps the device values)', async () => {
    mockQuery.single.mockResolvedValueOnce({ data: null, error: missingColumn() });
    await expect(fetchProfileSettings('user-1')).rejects.toThrow('does not exist');
  });

  it('unknown values read as the defaults', async () => {
    mockQuery.single.mockResolvedValueOnce({ data: { video_quality: 'hd' }, error: null });
    await expect(fetchProfileSettings('user-1')).resolves.toEqual(SETTINGS_DEFAULTS);
  });

  it('writes one column and checks a row was updated', async () => {
    await expect(saveProfileSetting('dataSaver', true)).resolves.toEqual({ userId: 'user-1' });
    expect(mockQuery.update).toHaveBeenCalledWith({ data_saver: true });
    expect(mockQuery.eq).toHaveBeenCalledWith('id', 'user-1');
    expect(mockQuery.select).toHaveBeenCalledWith('id');
  });

  it('a write fails without a session, or when PostgREST refuses it', async () => {
    getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await expect(saveProfileSetting('autoplayNext', false)).rejects.toThrow('No signed-in user');

    mockQuery.single.mockResolvedValueOnce({ data: null, error: missingColumn() });
    await expect(saveProfileSetting('autoplayNext', false)).rejects.toThrow('does not exist');
  });

  it('Content languages writes only the languages column (6.2-H)', async () => {
    await expect(saveLanguagePreferences(['tamil'])).resolves.toEqual({ userId: 'user-1', languages: ['tamil'] });
    expect(mockQuery.update).toHaveBeenCalledWith({ languages: ['tamil'] });
  });

  it('Log out ends the session on this device only (6.2-J)', async () => {
    signOut.mockResolvedValueOnce({ error: null });
    await logOut();
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });

    signOut.mockResolvedValueOnce({ error: new Error('offline') as never });
    await expect(logOut()).rejects.toThrow('offline');
  });

  it('Log out first lets pending saves/progress reach the account, then signs out (W3)', async () => {
    const order: string[] = [];
    setSyncHandler({ notify: jest.fn(), flushAll: async () => void order.push('flush') });
    signOut.mockImplementationOnce(async () => {
      order.push('signOut');
      return { error: null };
    });
    await logOut();
    setSyncHandler(null);
    expect(order).toEqual(['flush', 'signOut']);
  });
});
