import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchProfileDetails, profileDetailsQueryKey } from '@/features/edit-profile/profile-details-actions';
import { useProfileDetails } from '@/hooks/use-profile-details';
import { useAuthStore } from '@/store/auth';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/edit-profile/profile-details-actions', () => ({
  ...jest.requireActual('@/features/edit-profile/profile-details-actions'),
  fetchProfileDetails: jest.fn(),
}));

const fetchDetails = jest.mocked(fetchProfileDetails);
const DETAILS = { displayName: 'Asha', contactEmail: 'asha@example.com', avatarUrl: null };

const sessionOf = (id: string, isAnonymous = false) => ({ user: { id, is_anonymous: isAnonymous } }) as never;

let client: QueryClient;
const setup = (retry: number | false = false) => {
  client = new QueryClient({ defaultOptions: { queries: { retry, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useProfileDetails(), { wrapper });
};

describe('useProfileDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ session: null, status: 'ready' });
  });
  afterEach(() => client.clear());

  it('stays idle without a session: no request, no data', async () => {
    const { result } = await setup();
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
    expect(fetchDetails).not.toHaveBeenCalled();
  });

  it('stays idle for a guest (anonymous session), who has no profile page (6.3-G)', async () => {
    useAuthStore.setState({ session: sessionOf('guest-1', true) });
    const { result } = await setup();
    expect(result.current.fetchStatus).toBe('idle');
    expect(fetchDetails).not.toHaveBeenCalled();
  });

  it('loads the signed-in viewer’s details once, under their own query key', async () => {
    fetchDetails.mockResolvedValue(DETAILS);
    useAuthStore.setState({ session: sessionOf('user-1') });
    const { result } = await setup();
    await waitFor(() => expect(result.current.data).toEqual(DETAILS));
    expect(fetchDetails).toHaveBeenCalledTimes(1);
    expect(fetchDetails).toHaveBeenCalledWith('user-1');
    expect(client.getQueryData(profileDetailsQueryKey('user-1'))).toEqual(DETAILS);
  });

  it('signing in starts the request; signing out goes back to idle', async () => {
    fetchDetails.mockResolvedValue(DETAILS);
    const { result } = await setup();
    expect(fetchDetails).not.toHaveBeenCalled();
    await act(async () => useAuthStore.setState({ session: sessionOf('user-1') }));
    await waitFor(() => expect(result.current.data).toEqual(DETAILS));
    await act(async () => useAuthStore.setState({ session: null }));
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
  });

  it('another account never sees the previous account’s details', async () => {
    fetchDetails.mockImplementation(async (id) => ({ ...DETAILS, displayName: `name of ${id}` }));
    useAuthStore.setState({ session: sessionOf('user-1') });
    const { result } = await setup();
    await waitFor(() => expect(result.current.data?.displayName).toBe('name of user-1'));
    await act(async () => useAuthStore.setState({ session: sessionOf('user-2') }));
    await waitFor(() => expect(result.current.data?.displayName).toBe('name of user-2'));
  });

  it('reports a failure (and with retries off tries once)', async () => {
    fetchDetails.mockRejectedValue(new Error('offline'));
    useAuthStore.setState({ session: sessionOf('user-1') });
    const { result } = await setup(false);
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(fetchDetails).toHaveBeenCalledTimes(1);
  });

  it('retries a failed read once on a normal client (6.2-P), then gives up', async () => {
    jest.useFakeTimers();
    try {
      fetchDetails.mockRejectedValue(new Error('offline'));
      useAuthStore.setState({ session: sessionOf('user-1') });
      const { result } = await setup(3);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(60_000);
      });
      expect(result.current.isError).toBe(true);
      expect(fetchDetails).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
