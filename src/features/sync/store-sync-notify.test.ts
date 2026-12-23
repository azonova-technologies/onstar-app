import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { hideFromHistory, saveWatchProgress, unhideFromHistory } from '@/features/progress/watch-progress';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { setSyncHandler } from '@/features/sync/sync-notify';

/**
 * What the device stores tell the account sync (W3), and what they persist. Only these calls
 * reach the server later: a store that forgets to notify silently stops syncing.
 */
const notify = jest.fn();
const NOW = new Date('2026-10-28T10:00:00.000Z');
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  notify.mockClear();
  setSyncHandler({ notify, flushAll: jest.fn(async () => undefined) });
  useSavesStore.setState({ savedIds: {}, savedMeta: {} });
  useWatchProgressStore.setState({ records: {}, hidden: {} });
  notify.mockClear();
});

afterEach(() => setSyncHandler(null));

describe('watch progress → sync', () => {
  const input = { seriesId: 'a', episodeNumber: 3, positionSeconds: 10, durationSeconds: 60 };

  it('a save is notified as progress, not urgent by default', async () => {
    await saveWatchProgress(input);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('progress', 'a', { urgent: false });
  });

  it('a save on pause / leaving is urgent', async () => {
    await saveWatchProgress(input, { urgent: true });
    expect(notify).toHaveBeenCalledWith('progress', 'a', { urgent: true });
  });

  it('hiding notifies each series urgently; so does putting them back; hiding nothing notifies nothing', () => {
    hideFromHistory(['a', 'b'], NOW);
    expect(notify.mock.calls).toEqual([
      ['progress', 'a', { urgent: true }],
      ['progress', 'b', { urgent: true }],
    ]);
    notify.mockClear();
    unhideFromHistory(['a', 'b']);
    expect(notify.mock.calls).toEqual([
      ['progress', 'a', { urgent: true }],
      ['progress', 'b', { urgent: true }],
    ]);
    notify.mockClear();
    hideFromHistory([]);
    unhideFromHistory([]);
    expect(notify).not.toHaveBeenCalled();
  });

  it('a failing sync handler never breaks the store change', async () => {
    notify.mockImplementation(() => {
      throw new Error('sync is down');
    });
    expect(() => hideFromHistory(['a'], NOW)).not.toThrow();
    expect(useWatchProgressStore.getState().hidden).toEqual({ a: NOW.toISOString() });
    notify.mockReset();
  });

  it('with no sync running, the stores work alone', () => {
    setSyncHandler(null);
    expect(() => hideFromHistory(['a'], NOW)).not.toThrow();
    expect(notify).not.toHaveBeenCalled();
  });
});

describe('saves → sync', () => {
  it('saving and unsaving notify the series', () => {
    useSavesStore.getState().toggle('a', 5, NOW);
    useSavesStore.getState().toggle('a');
    expect(notify.mock.calls).toEqual([
      ['save', 'a', undefined],
      ['save', 'a', undefined],
    ]);
  });

  it('removeMany notifies only what it actually removed; restore notifies what it put back', () => {
    useSavesStore.getState().toggle('a', 1, NOW);
    useSavesStore.getState().toggle('b', 1, NOW);
    notify.mockClear();
    const removed = useSavesStore.getState().removeMany(['a', 'missing']);
    expect(notify.mock.calls).toEqual([['save', 'a', undefined]]);
    notify.mockClear();
    useSavesStore.getState().restore(removed);
    expect(notify.mock.calls).toEqual([['save', 'a', undefined]]);
  });

  it('markSeen notifies when the count changes, and not when it is already that count or the series is not saved', () => {
    useSavesStore.getState().toggle('a', 5, NOW);
    notify.mockClear();
    useSavesStore.getState().markSeen('a', 5);
    useSavesStore.getState().markSeen('not-saved', 9);
    expect(notify).not.toHaveBeenCalled();
    useSavesStore.getState().markSeen('a', 9);
    expect(notify.mock.calls).toEqual([['save', 'a', undefined]]);
  });
});

describe('saves persistence', () => {
  it('saves are stored under their own key, without the actions', async () => {
    useSavesStore.getState().toggle('a', 12, NOW);
    await flush();
    const stored = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.savedSeries)) ?? '{}');
    expect(stored.state).toEqual({
      savedIds: { a: true },
      savedMeta: { a: { savedAt: NOW.toISOString(), seenReleasedCount: 12 } },
    });
  });

  it('rehydrates what was stored, including the original save time and seen count', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.savedSeries,
      JSON.stringify({
        state: { savedIds: { z: true }, savedMeta: { z: { savedAt: '2026-09-01T00:00:00.000Z', seenReleasedCount: 7 } } },
        version: 0,
      }),
    );
    await useSavesStore.persist.rehydrate();
    expect(useSavesStore.getState().savedIds).toEqual({ z: true });
    expect(useSavesStore.getState().savedMeta.z).toEqual({ savedAt: '2026-09-01T00:00:00.000Z', seenReleasedCount: 7 });
  });
});
