import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { fetchPreferences, profilePreferencesQueryKey } from '@/lib/profile-preferences';
import { useAuthStore } from '@/store/auth';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/profile-preferences', () => ({
  ...jest.requireActual('@/lib/profile-preferences'),
  fetchPreferences: jest.fn(),
}));

const fetchPrefs = jest.mocked(fetchPreferences);
const PREFS = { genres: ['romance'], languages: ['hindi'] } as never;
const sessionOf = (id: string) => ({ user: { id } }) as never;

let client: QueryClient;
const setup = () => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useProfilePreferences(), { wrapper });
};

describe('useProfilePreferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ session: null, status: 'ready' });
  });
  afterEach(() => client.clear());

  it('stays idle until there is a session', async () => {
    const { result } = await setup();
    expect(result.current.fetchStatus).toBe('idle');
    expect(fetchPrefs).not.toHaveBeenCalled();
  });

  it('loads the signed-in user’s genres and languages under their own key', async () => {
    fetchPrefs.mockResolvedValue(PREFS);
    useAuthStore.setState({ session: sessionOf('user-1') });
    const { result } = await setup();
    await waitFor(() => expect(result.current.data).toEqual(PREFS));
    expect(fetchPrefs).toHaveBeenCalledWith('user-1');
    expect(fetchPrefs).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(profilePreferencesQueryKey('user-1'))).toEqual(PREFS);
  });

  it('starts when the session arrives and stops when it goes', async () => {
    fetchPrefs.mockResolvedValue(PREFS);
    const { result } = await setup();
    await act(async () => useAuthStore.setState({ session: sessionOf('user-1') }));
    await waitFor(() => expect(result.current.data).toEqual(PREFS));
    await act(async () => useAuthStore.setState({ session: null }));
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
  });

  it('a different user gets their own preferences, not the cached ones', async () => {
    fetchPrefs.mockImplementation(async (id) => ({ genres: [id], languages: [] }) as never);
    useAuthStore.setState({ session: sessionOf('user-1') });
    const { result } = await setup();
    await waitFor(() => expect(result.current.data).toEqual({ genres: ['user-1'], languages: [] }));
    await act(async () => useAuthStore.setState({ session: sessionOf('user-2') }));
    await waitFor(() => expect(result.current.data).toEqual({ genres: ['user-2'], languages: [] }));
  });

  it('exposes a failed read as an error', async () => {
    fetchPrefs.mockRejectedValue(new Error('offline'));
    useAuthStore.setState({ session: sessionOf('user-1') });
    const { result } = await setup();
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
