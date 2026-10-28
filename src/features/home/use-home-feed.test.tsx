import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { MOCK_HOME_FEED } from '@/data/mock-home';
import { useHomeFeed } from '@/features/home/use-home-feed';
import { createQueryClient } from '@/lib/query-client';

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('useHomeFeed', () => {
  it('starts pending, then returns the feed', async () => {
    const client = createQueryClient();
    // No 5-minute GC timer to keep Jest alive.
    client.setDefaultOptions({ queries: { gcTime: Infinity } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = await renderHook(() => useHomeFeed(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual({ ...MOCK_HOME_FEED, historyHidden: {} }));
    await act(async () => flushNotifications());
    client.clear();
  });
});
