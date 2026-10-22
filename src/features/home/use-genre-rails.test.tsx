import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { GENRES } from '@/constants/taste-picker';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { useGenreRails } from '@/features/home/use-genre-rails';
import { fetchPreferences } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import type { GenreFilter } from '@/types/home';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/profile-preferences', () => ({
  ...jest.requireActual('@/lib/profile-preferences'),
  fetchPreferences: jest.fn(),
}));

const fetchPrefs = jest.mocked(fetchPreferences);

const session: Session = {
  access_token: 'access',
  refresh_token: 'refresh',
  expires_in: 3600,
  token_type: 'bearer',
  user: { id: 'user-1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-10-22T00:00:00Z' },
};

const titles = (rails: { title: string }[]) => rails.map((rail) => rail.title);
let client = createQueryClient();

async function renderRails(filter: GenreFilter = 'all') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useGenreRails(MOCK_HOME_FEED.catalogue, filter), { wrapper });
}

describe('useGenreRails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = createQueryClient();
    // No retries, so a failed read settles at once; no GC timers to keep Jest alive.
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('is loading while the session is being restored', async () => {
    useAuthStore.setState({ session: null, status: 'restoring' });
    const { result } = await renderRails();

    expect(result.current.isLoading).toBe(true);
  });

  it('shows every genre for a visitor with no session', async () => {
    useAuthStore.setState({ session: null, status: 'ready' });
    const { result } = await renderRails();

    expect(result.current.isLoading).toBe(false);
    expect(titles(result.current.rails)).toEqual(GENRES.map((genre) => genre.label));
    expect(fetchPrefs).not.toHaveBeenCalled();
  });

  it('shows only the picked genres once they load', async () => {
    useAuthStore.setState({ session, status: 'ready' });
    fetchPrefs.mockResolvedValue({ genres: ['family', 'romance', 'revenge'], languages: [] });
    const { result } = await renderRails();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(titles(result.current.rails)).toEqual(['Romance', 'Revenge', 'Family']);
    expect(fetchPrefs).toHaveBeenCalledWith('user-1');
  });

  it('falls back to every genre when the read fails', async () => {
    useAuthStore.setState({ session, status: 'ready' });
    fetchPrefs.mockRejectedValue(new Error('column profiles.genres does not exist'));
    const { result } = await renderRails();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(titles(result.current.rails)).toHaveLength(GENRES.length);
  });

  it('applies the filter', async () => {
    await act(async () => useAuthStore.setState({ session: null, status: 'ready' }));
    const { result } = await renderRails('crime');

    expect(titles(result.current.rails)).toEqual(['Crime']);
  });
});
