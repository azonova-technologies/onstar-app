import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchSeriesDetail } from '@/features/series/series-detail';
import { useSeriesDetail } from '@/features/series/use-series-detail';
import { createQueryClient } from '@/lib/query-client';

jest.mock('@/features/series/series-detail', () => ({
  ...jest.requireActual('@/features/series/series-detail'),
  fetchSeriesDetail: jest.fn(),
}));

const fetchMock = jest.mocked(fetchSeriesDetail);
const realFetch = jest.requireActual<typeof import('@/features/series/series-detail')>(
  '@/features/series/series-detail',
).fetchSeriesDetail;

/** TanStack batches observer updates on a 0 ms timer; let it fire inside act() before teardown. */
const flushNotifications = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let client = createQueryClient();
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useSeriesDetail (3.1-A)', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(realFetch);
    client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  });

  afterEach(async () => {
    await act(flushNotifications);
  });

  it('stays idle for an unknown id (no request)', async () => {
    const { result } = await renderHook(() => useSeriesDetail('nope'), { wrapper });
    await act(flushNotifications);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
  });

  it('loads a known series under ["series", { id }]', async () => {
    const { result } = await renderHook(() => useSeriesDetail('ceo-secret-bride'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMock).toHaveBeenCalledWith({ seriesId: 'ceo-secret-bride' });
    expect(result.current.data?.series.id).toBe('ceo-secret-bride');
    expect(client.getQueryData(['series', { id: 'ceo-secret-bride' }])).toBe(result.current.data);
  });

  it('reports a failed load', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const { result } = await renderHook(() => useSeriesDetail('ceo-secret-bride'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
