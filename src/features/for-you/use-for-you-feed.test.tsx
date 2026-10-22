import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { FOR_YOU_FEED } from '@/constants/for-you';
import { MOCK_FOR_YOU_SERIES } from '@/data/mock-for-you';
import { useForYouFeed } from '@/features/for-you/use-for-you-feed';
import { fetchPreferences } from '@/lib/profile-preferences';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';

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

let client = createQueryClient();

async function renderFeed() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useForYouFeed(), { wrapper });
}

const seriesIds = (pages: { items: readonly { series: { id: string } }[] }[]) =>
  pages.flatMap((page) => page.items.map((item) => item.series.id));

describe('useForYouFeed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(async () => flushNotifications());
    client.clear();
  });

  it('waits while the session is being restored', async () => {
    useAuthStore.setState({ session: null, status: 'restoring' });
    const { result } = await renderFeed();
    expect(result.current.isPending).toBe(true);
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('loads the unfiltered feed for a guest without a session, one page at a time', async () => {
    useAuthStore.setState({ session: null, status: 'ready' });
    const { result } = await renderFeed();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages).toHaveLength(1);
    expect(result.current.data?.pages[0].items).toHaveLength(FOR_YOU_FEED.pageSize);
    expect(result.current.hasNextPage).toBe(true);

    while (result.current.hasNextPage) {
      await act(async () => {
        await result.current.fetchNextPage();
      });
    }
    expect(new Set(seriesIds(result.current.data?.pages ?? [])).size).toBe(MOCK_FOR_YOU_SERIES.length);
    expect(fetchPrefs).not.toHaveBeenCalled();
  });

  it('puts the saved genres first', async () => {
    useAuthStore.setState({ session, status: 'ready' });
    fetchPrefs.mockResolvedValue({ genres: ['thriller'], languages: [] });
    const { result } = await renderFeed();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const first = result.current.data?.pages[0].items.slice(0, 2).map((item) => item.series.genre);
    expect(first).toEqual(['thriller', 'thriller']);
  });

  it('applies saved languages', async () => {
    useAuthStore.setState({ session, status: 'ready' });
    fetchPrefs.mockResolvedValue({ genres: [], languages: ['tamil'] });
    const { result } = await renderFeed();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const languages = result.current.data?.pages[0].items.map((item) => item.series.language);
    expect(new Set(languages)).toEqual(new Set(['tamil']));
  });

  it('falls back to the unfiltered feed when the saved picks can’t be read', async () => {
    useAuthStore.setState({ session, status: 'ready' });
    fetchPrefs.mockRejectedValue(new Error('column profiles.genres does not exist'));
    const { result } = await renderFeed();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0].items).toHaveLength(FOR_YOU_FEED.pageSize);
  });
});
