import { Platform } from 'react-native';

import { DeleteAccountError, requestAccountDeletion } from '@/features/delete-account/delete-account-actions';
import { signInAsync } from '@/test-support/expo-apple-authentication-mock';
import { getNetworkStateAsync, mockNetwork, NetworkStateType } from '@/test-support/expo-network-mock';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { ios: { bundleIdentifier: 'com.onstartv.app.staging' } } },
}));

const mockInvoke = jest.fn();
const mockGetSession = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => mockInvoke(...args) }, auth: { getSession: () => mockGetSession() } },
}));

const ONLINE = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
const OFFLINE = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };
const SESSION = { data: { session: { access_token: 'token', user: { id: 'u1' } } }, error: null };

async function failureOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof DeleteAccountError ? error.failure : 'other';
  }
  return 'none';
}

describe('Delete account actions (6.5-K)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNetwork.state = ONLINE;
    mockGetSession.mockResolvedValue(SESSION);
    mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });
  });

  it('calls the delete-account Edge Function with POST', async () => {
    expect(await failureOf(requestAccountDeletion())).toBe('none');
    // One request, to the one function, with an empty body: the server knows who from the session.
    expect(mockInvoke.mock.calls).toEqual([['delete-account', { method: 'POST', body: {} }]]);
  });

  it('offline: no request at all', async () => {
    mockNetwork.state = OFFLINE;
    expect(await failureOf(requestAccountDeletion())).toBe('offline');
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it('UNKNOWN (web) is not offline (6.4-T)', async () => {
    mockNetwork.state = { type: NetworkStateType.UNKNOWN, isConnected: false, isInternetReachable: false };
    expect(await failureOf(requestAccountDeletion())).toBe('none');
  });

  it('no session: expired, no request', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await failureOf(requestAccountDeletion())).toBe('expired');
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it('401 → expired', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: { name: 'FunctionsHttpError', context: { status: 401 } } });
    expect(await failureOf(requestAccountDeletion())).toBe('expired');
  });

  it.each([403, 405, 500])('%s → failed', async (status) => {
    mockInvoke.mockResolvedValue({ data: null, error: { name: 'FunctionsHttpError', context: { status } } });
    expect(await failureOf(requestAccountDeletion())).toBe('failed');
  });

  it('a network error that turns out offline → offline', async () => {
    mockInvoke.mockImplementation(async () => {
      mockNetwork.state = OFFLINE;
      return { data: null, error: { name: 'FunctionsFetchError', context: new TypeError('Failed to fetch') } };
    });
    expect(await failureOf(requestAccountDeletion())).toBe('offline');
  });

  it('a network error while online → failed', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError', context: new TypeError('x') } });
    expect(await failureOf(requestAccountDeletion())).toBe('failed');
  });

  it('a thrown error → failed', async () => {
    mockInvoke.mockRejectedValue(new Error('boom'));
    expect(await failureOf(requestAccountDeletion())).toBe('failed');
  });

  it('a failed network check counts as online', async () => {
    getNetworkStateAsync.mockRejectedValueOnce(new Error('no network module'));
    expect(await failureOf(requestAccountDeletion())).toBe('none');
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });
});

describe('Delete account with Sign in with Apple', () => {
  const APPLE_SESSION = {
    data: { session: { access_token: 'token', user: { id: 'u1', identities: [{ provider: 'apple' }] } } },
    error: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockNetwork.state = ONLINE;
    mockGetSession.mockResolvedValue(APPLE_SESSION);
    mockInvoke.mockResolvedValue({ data: { ok: true, appleRevoked: true }, error: null });
    signInAsync.mockResolvedValue({ identityToken: 'id', authorizationCode: 'code', fullName: null });
  });
  afterEach(() => {
    Platform.OS = 'ios';
  });

  it('confirms with Apple and sends the code for revocation', async () => {
    await expect(requestAccountDeletion()).resolves.toEqual({ appleAccessRemains: false });
    expect(mockInvoke).toHaveBeenCalledWith('delete-account', {
      method: 'POST',
      body: { apple: { authorizationCode: 'code', clientId: 'com.onstartv.app.staging' } },
    });
  });

  it('deletes nothing when the Apple sheet is closed', async () => {
    signInAsync.mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));

    expect(await failureOf(requestAccountDeletion())).toBe('appleCancelled');
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it('still deletes when Apple cannot give a code, and says access remains', async () => {
    signInAsync.mockRejectedValue(new Error('unavailable'));
    mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await expect(requestAccountDeletion()).resolves.toEqual({ appleAccessRemains: true });
    expect(mockInvoke).toHaveBeenCalledWith('delete-account', { method: 'POST', body: {} });
  });

  it('on web, shows no Apple sheet and says access remains', async () => {
    Platform.OS = 'web';
    mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await expect(requestAccountDeletion()).resolves.toEqual({ appleAccessRemains: true });
    expect(signInAsync).not.toHaveBeenCalled();
  });
});
