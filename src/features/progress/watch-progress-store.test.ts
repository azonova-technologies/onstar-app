import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { buildFixedRails, fetchHomeFeed } from '@/features/home/home-feed';
import {
  getHistoryHidden,
  getWatchProgress,
  hideFromHistory,
  saveWatchProgress,
  unhideFromHistory,
} from '@/features/progress/watch-progress';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import { seriesDetailFrom } from '@/features/series/series-detail';

const NOW = new Date('2026-10-28T10:00:00.000Z');
const ceo = MOCK_HOME_FEED.continueWatching[0].series;
const badla = MOCK_HOME_FEED.continueWatching[1].series;

describe('watch-progress store — History markers (5.2-E)', () => {
  beforeEach(() => {
    useWatchProgressStore.setState({ records: {}, hidden: {} });
  });

  it('hide marks series with the time; unhide drops them; the records stay', async () => {
    await saveWatchProgress({ seriesId: ceo.id, episodeNumber: 12, positionSeconds: 40, durationSeconds: 100 });
    hideFromHistory([ceo.id, badla.id], NOW);
    expect(await getHistoryHidden()).toEqual({ [ceo.id]: NOW.toISOString(), [badla.id]: NOW.toISOString() });
    expect((await getWatchProgress(ceo.id))?.episodeNumber).toBe(12);

    unhideFromHistory([ceo.id]);
    expect(await getHistoryHidden()).toEqual({ [badla.id]: NOW.toISOString() });
  });

  it('watching again (a new save) clears the marker, so the row comes back', async () => {
    hideFromHistory([ceo.id], NOW);
    await saveWatchProgress({ seriesId: ceo.id, episodeNumber: 13, positionSeconds: 3, durationSeconds: 100 });
    expect(await getHistoryHidden()).toEqual({});
  });

  it('hiding nothing / unhiding unknown ids changes nothing', () => {
    const before = useWatchProgressStore.getState().hidden;
    hideFromHistory([]);
    unhideFromHistory(['nope']);
    expect(useWatchProgressStore.getState().hidden).toBe(before);
  });

  it('markers are stored with the records under the same key (no new key)', async () => {
    hideFromHistory([ceo.id], NOW);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const stored = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.watchProgress)) ?? '{}');
    expect(stored.state).toEqual({ records: {}, hidden: { [ceo.id]: NOW.toISOString() } });
  });

  it('data stored before 5.2 (records only) loads with no markers, no migration', async () => {
    const record = { episodeNumber: 2, positionSeconds: 5, durationSeconds: 100, updatedAt: NOW.toISOString(), furthestEpisodeNumber: 2 };
    // (setState writes storage, so the old-format data goes in after it.)
    useWatchProgressStore.setState({ records: {}, hidden: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await AsyncStorage.setItem(STORAGE_KEYS.watchProgress, JSON.stringify({ state: { records: { [ceo.id]: record } }, version: 0 }));
    await useWatchProgressStore.persist.rehydrate();
    expect(useWatchProgressStore.getState().records).toEqual({ [ceo.id]: record });
    expect(useWatchProgressStore.getState().hidden).toEqual({});
  });
});

describe('what a History removal changes elsewhere (5.2-E)', () => {
  beforeEach(() => {
    useWatchProgressStore.setState({ records: {}, hidden: {} });
  });

  it('Home\'s Continue watching rail (and its See all page) skip removed series', async () => {
    hideFromHistory([ceo.id], NOW);
    const feed = await fetchHomeFeed();
    const rail = buildFixedRails(feed).find((candidate) => candidate.id === 'continue-watching');
    expect(rail?.cards.map((card) => card.series.id)).not.toContain(ceo.id);
    expect(rail?.cards).toHaveLength(MOCK_HOME_FEED.continueWatching.length - 1);
    // The full progress list is kept for My List and History.
    expect(feed.continueWatching.map((item) => item.series.id)).toContain(ceo.id);
  });

  it('the Series page keeps its resume point and unlocks', async () => {
    hideFromHistory([ceo.id], NOW);
    const feed = await fetchHomeFeed();
    const detail = seriesDetailFrom(feed.catalogue, feed.continueWatching, { seriesId: ceo.id });
    expect(detail?.progress?.episodeNumber).toBe(12);
  });

  it('removing every series empties the rail; Undo (unhide) brings them back', async () => {
    const ids = MOCK_HOME_FEED.continueWatching.map((item) => item.series.id);
    hideFromHistory(ids, NOW);
    expect(buildFixedRails(await fetchHomeFeed()).some((rail) => rail.id === 'continue-watching')).toBe(false);
    unhideFromHistory(ids);
    expect(buildFixedRails(await fetchHomeFeed())[0].cards).toHaveLength(ids.length);
  });
});
