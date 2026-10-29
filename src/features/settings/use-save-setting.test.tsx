import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { SETTINGS_DEFAULTS } from '@/constants/settings';
import { profileSettingsQueryKey, saveProfileSetting } from '@/features/settings/settings-actions';
import { useSettingsStore } from '@/features/settings/settings-store';
import { useSaveSetting } from '@/features/settings/use-save-setting';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/settings/settings-actions', () => ({
  ...jest.requireActual<typeof import('@/features/settings/settings-actions')>('@/features/settings/settings-actions'),
  saveProfileSetting: jest.fn(),
}));

const save = jest.mocked(saveProfileSetting);
const session = { user: { id: 'u1', is_anonymous: true } } as unknown as Session;
let client: QueryClient;

/** A promise the test settles by hand. */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<{ userId: string }>((res, rej) => {
    resolve = () => res({ userId: 'u1' });
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function renderSave(onFailed = jest.fn()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useSaveSetting({ onFailed }), { wrapper });
  return { change: () => result.current, onFailed };
}

const values = () => useSettingsStore.getState().values;

describe('useSaveSetting (instant save, 6.2 fixed rule)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = createQueryClient();
    useSettingsStore.setState({ values: { ...SETTINGS_DEFAULTS }, saving: {} });
    useAuthStore.setState({ session, status: 'ready' });
  });

  afterEach(() => client.clear());

  it('shows the value at once and writes it to the profile (guests too)', async () => {
    const write = deferred();
    save.mockReturnValueOnce(write.promise);
    client.setQueryData(profileSettingsQueryKey('u1'), { ...SETTINGS_DEFAULTS });
    const { change } = await renderSave();

    let changed = false;
    await act(async () => {
      changed = change()('dataSaver', true);
    });
    expect(changed).toBe(true);
    expect(values().dataSaver).toBe(true);
    expect(useSettingsStore.getState().saving.dataSaver).toBe(true);
    expect(save).toHaveBeenCalledWith('dataSaver', true);

    await act(async () => write.resolve());
    expect(useSettingsStore.getState().saving).toEqual({});
    expect(client.getQueryData(profileSettingsQueryKey('u1'))).toEqual({ ...SETTINGS_DEFAULTS, dataSaver: true });
  });

  it('a failed save puts the value back and says so', async () => {
    save.mockRejectedValueOnce(new Error('column does not exist'));
    const { change, onFailed } = await renderSave();

    await act(async () => {
      change()('autoplayNext', false);
    });

    expect(values().autoplayNext).toBe(true);
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith('autoplayNext');
    expect(useSettingsStore.getState().saving).toEqual({});
  });

  it('fast taps: one write at a time, the latest value goes next', async () => {
    const first = deferred();
    const second = deferred();
    save.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { change } = await renderSave();

    await act(async () => {
      change()('notifyRewards', false);
      change()('notifyRewards', true);
      change()('notifyRewards', false);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(values().notifyRewards).toBe(false);

    await act(async () => first.resolve());
    // The queued value equals the one just saved: nothing more to send.
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => {
      change()('notifyRewards', true);
    });
    expect(save).toHaveBeenCalledTimes(2);
    await act(async () => second.resolve());
    expect(values().notifyRewards).toBe(true);
  });

  it('a queued write that fails goes back to the last value the profile accepted', async () => {
    const first = deferred();
    save.mockReturnValueOnce(first.promise).mockRejectedValueOnce(new Error('offline'));
    const { change, onFailed } = await renderSave();

    await act(async () => {
      change()('videoQuality', '720p');
      change()('videoQuality', '480p');
    });
    await act(async () => first.resolve());

    expect(save).toHaveBeenNthCalledWith(2, 'videoQuality', '480p');
    expect(values().videoQuality).toBe('720p');
    expect(onFailed).toHaveBeenCalledWith('videoQuality');
  });

  it('the same value is not a change', async () => {
    const { change } = await renderSave();
    let changed = true;
    await act(async () => {
      changed = change()('autoplayNext', true);
    });
    expect(changed).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('with no session, keeps it on the device only', async () => {
    useAuthStore.setState({ session: null, status: 'ready' });
    const { change, onFailed } = await renderSave();

    await act(async () => {
      change()('dataSaver', true);
    });

    expect(values().dataSaver).toBe(true);
    expect(save).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
  });
});
