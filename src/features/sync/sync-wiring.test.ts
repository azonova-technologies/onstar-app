import { useLikesStore } from '@/features/for-you/use-series-likes';
import { initialSavedState, useSavesStore } from '@/features/for-you/use-series-saves';
import { hideFromHistory, saveWatchProgress, unhideFromHistory } from '@/features/progress/watch-progress';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { setSyncHandler } from '@/features/sync/sync-notify';
import { flushSyncBeforeSignOut } from '@/features/sync/sync-notify';

const notify = jest.fn();
const flushAll = jest.fn(async () => undefined);

beforeEach(() => {
  jest.clearAllMocks();
  setSyncHandler({ notify, flushAll });
  useSavesStore.setState({ savedIds: {}, savedMeta: {} });
  useLikesStore.setState({ likedIds: {} });
  useWatchProgressStore.setState({ records: {}, hidden: {} });
});
afterEach(() => setSyncHandler(null));

describe('stores tell the sync engine what changed', () => {
  it('saving, unsaving, removing, undoing and marking seen', () => {
    useSavesStore.getState().toggle('a', 3);
    expect(notify).toHaveBeenLastCalledWith('save', 'a', undefined);
    const removed = useSavesStore.getState().removeMany(['a']);
    expect(notify).toHaveBeenLastCalledWith('save', 'a', undefined);
    notify.mockClear();
    useSavesStore.getState().restore(removed);
    expect(notify).toHaveBeenCalledWith('save', 'a', undefined);
    notify.mockClear();
    useSavesStore.getState().markSeen('a', 9);
    expect(notify).toHaveBeenCalledWith('save', 'a', undefined);
  });

  it('markSeen with nothing to change stays quiet', () => {
    useSavesStore.getState().toggle('a', 3);
    notify.mockClear();
    useSavesStore.getState().markSeen('a', 3);
    expect(notify).not.toHaveBeenCalled();
  });

  it('likes', () => {
    useLikesStore.getState().toggle('a');
    useLikesStore.getState().like('b');
    expect(notify).toHaveBeenCalledWith('like', 'a', undefined);
    expect(notify).toHaveBeenCalledWith('like', 'b', undefined);
  });

  it('progress: periodic saves are throttled, pause/leave are urgent, hide and unhide are urgent', async () => {
    const input = { seriesId: 'a', episodeNumber: 2, positionSeconds: 5, durationSeconds: 60 };
    await saveWatchProgress(input);
    expect(notify).toHaveBeenLastCalledWith('progress', 'a', { urgent: false });
    await saveWatchProgress(input, { urgent: true });
    expect(notify).toHaveBeenLastCalledWith('progress', 'a', { urgent: true });
    hideFromHistory(['a']);
    expect(notify).toHaveBeenLastCalledWith('progress', 'a', { urgent: true });
    unhideFromHistory(['a']);
    expect(notify).toHaveBeenLastCalledWith('progress', 'a', { urgent: true });
  });

  it('with no engine running (mock catalogue, no session) nothing happens and nothing throws', () => {
    setSyncHandler(null);
    expect(() => useLikesStore.getState().toggle('a')).not.toThrow();
  });

  it('a throwing engine never breaks the screen', () => {
    notify.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    expect(() => useLikesStore.getState().toggle('a')).not.toThrow();
    expect(useLikesStore.getState().likedIds).toEqual({ a: true });
  });
});

describe('what a new store starts with (W3 #6)', () => {
  it('the mock catalogue seeds the sample list; the live catalogue starts empty', () => {
    expect(Object.keys(initialSavedState('mock').savedIds)).toHaveLength(6);
    expect(initialSavedState('live')).toEqual({ savedIds: {}, savedMeta: {} });
  });
});

describe('before signing out', () => {
  it('asks the engine to send everything, and never throws', async () => {
    await flushSyncBeforeSignOut();
    expect(flushAll).toHaveBeenCalledWith(3000);
    flushAll.mockRejectedValueOnce(new Error('x'));
    await expect(flushSyncBeforeSignOut()).resolves.toBeUndefined();
  });
});
