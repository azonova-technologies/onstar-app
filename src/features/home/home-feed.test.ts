import { HOME_COPY, HOME_RAIL_IDS } from '@/constants/home';
import { collectionHref, genreHref } from '@/constants/routes';
import { GENRES } from '@/constants/taste-picker';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { useWatchProgressStore } from '@/features/progress/watch-progress-store';
import {
  buildFixedRails,
  fetchHomeFeed,
  genreLabel,
  genreMeta,
  deriveGenres,
  heroMeta,
  languageLabel,
  selectGenreRails,
} from '@/features/home/home-feed';
import type { HomeFeed, Series } from '@/types/home';

const series = (overrides: Partial<Series>): Series => ({
  id: 'id',
  title: 'Title',
  genre: 'romance',
  language: 'hindi',
  episodeCount: 60,
  releasedEpisodeCount: 60,
  status: 'completed',
  hook: 'Hook',
  synopsis: 'Synopsis',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 0,
  tags: [],
  cast: [],
  isNew: false,
  publishedAt: '2026-01-01',
  ...overrides,
});

const EMPTY_FEED: HomeFeed = { banners: [], continueWatching: [], trending: [], newReleases: [], catalogue: [] };

describe('fetchHomeFeed', () => {
  it('resolves the typed feed', async () => {
    // Nothing saved on this device: the sample feed as is (3.2 merges saved progress into Continue watching).
    await expect(fetchHomeFeed()).resolves.toEqual({ ...MOCK_HOME_FEED, historyHidden: {} });
  });
});

describe('mock catalogue', () => {
  it('has at least one series for every catalogue genre', () => {
    for (const { id } of GENRES) {
      expect(MOCK_HOME_FEED.catalogue.some((item) => item.genre === id)).toBe(true);
    }
  });
});

describe('labels', () => {
  it('maps ids to catalogue labels', () => {
    expect(genreLabel('historical')).toBe('Historical');
    expect(languageLabel('tamil')).toBe('Tamil');
  });

  it('builds the card and hero meta lines', () => {
    const item = series({ genre: 'revenge', episodeCount: 80, releasedEpisodeCount: 80, language: 'english', status: 'ongoing' });
    expect(genreMeta(item)).toBe('Revenge · 80 eps');
    expect(heroMeta(item)).toBe('80 episodes · Revenge · English · Ongoing');
  });

  it('counts what can be watched: cards the released episodes, longer lines "n of N" while more are coming', () => {
    const item = series({ genre: 'revenge', episodeCount: 5, releasedEpisodeCount: 1, language: 'english', status: 'ongoing' });
    expect(genreMeta(item)).toBe('Revenge · 1 ep');
    expect(heroMeta(item)).toBe('1 of 5 episodes · Revenge · English · Ongoing');
  });
});

describe('fetchHomeFeed with saved progress (3.2 §1.4)', () => {
  afterEach(() => useWatchProgressStore.setState({ records: {} }));

  it('saved progress wins, a first-time series appears, newest first', async () => {
    useWatchProgressStore.getState().save({ seriesId: 'monsoon-hearts', episodeNumber: 2, positionSeconds: 30, durationSeconds: 60 });
    useWatchProgressStore.getState().save({ seriesId: 'ceo-secret-bride', episodeNumber: 13, positionSeconds: 6, durationSeconds: 12 });
    const feed = await fetchHomeFeed();
    const rail = buildFixedRails(feed)[0];
    expect(rail.cards.slice(0, 2).map((card) => [card.series.id, card.subtitle, card.progress])).toEqual([
      ['ceo-secret-bride', 'EP 13 / 60', 0.5],
      ['monsoon-hearts', 'EP 2 / 50', 0.5],
    ]);
    // 7 sample entries (5 + the two My List samples, 5.1-N) + Monsoon Hearts watched for the first time.
    expect(rail.cards).toHaveLength(8);
  });
});

describe('buildFixedRails', () => {
  it('builds Continue watching, Trending and New releases in wireframe order', () => {
    const rails = buildFixedRails(MOCK_HOME_FEED);

    expect(rails.map((rail) => rail.title)).toEqual([HOME_COPY.continueWatching, HOME_COPY.trending, HOME_COPY.newReleases]);
    expect(rails[0].seeAllHref).toEqual(collectionHref(HOME_RAIL_IDS.continueWatching));
  });

  it('shows the episode and where in it the viewer stopped (3.2: position / duration)', () => {
    const watched = series({ id: 'a', episodeCount: 60 });
    const [rail] = buildFixedRails({
      ...EMPTY_FEED,
      continueWatching: [
        { series: watched, lastWatched: { seriesId: 'a', number: 12 }, positionSeconds: 42, durationSeconds: 84 },
      ],
    });

    expect(rail.cards[0]).toMatchObject({ subtitle: 'EP 12 / 60', progress: 0.5 });
  });

  it('caps the bar at 1 and draws 0 when the length is unknown', () => {
    const [rail] = buildFixedRails({
      ...EMPTY_FEED,
      continueWatching: [
        { series: series({ id: 'a' }), lastWatched: { seriesId: 'a', number: 2 }, positionSeconds: 99, durationSeconds: 60 },
        { series: series({ id: 'b' }), lastWatched: { seriesId: 'b', number: 1 }, positionSeconds: 10, durationSeconds: 0 },
        { series: series({ id: 'c' }), lastWatched: { seriesId: 'c', number: 1 } },
      ],
    });

    expect(rail.cards.map((card) => card.progress)).toEqual([1, 0, 0]);
  });

  it('numbers Trending from 1', () => {
    const [rail] = buildFixedRails({ ...EMPTY_FEED, trending: [series({ id: 'a' }), series({ id: 'b' })] });

    expect(rail.cards.map((card) => card.rank)).toEqual([1, 2]);
    expect(rail.cards[0].subtitle).toBe('Romance · 60 eps');
  });

  it('labels New releases with released / total episodes', () => {
    const [rail] = buildFixedRails({
      ...EMPTY_FEED,
      newReleases: [
        series({ id: 'a', releasedEpisodeCount: 20, episodeCount: 60 }),
        series({ id: 'b', releasedEpisodeCount: 45, episodeCount: 45 }),
      ],
    });

    expect(rail.cards.map((card) => card.subtitle)).toEqual(['New · 20 of 60 eps', 'New · 45 eps']);
  });

  it('leaves out empty rails', () => {
    expect(buildFixedRails(EMPTY_FEED)).toEqual([]);
  });
});

describe('selectGenreRails', () => {
  const catalogue = [
    series({ id: 'r-hindi', genre: 'romance', language: 'hindi' }),
    series({ id: 'r-tamil', genre: 'romance', language: 'tamil' }),
    series({ id: 'family-hindi', genre: 'family', language: 'hindi' }),
    series({ id: 'crime-tamil', genre: 'crime', language: 'tamil' }),
  ];
  const titles = (rails: ReturnType<typeof selectGenreRails>) => rails.map((rail) => rail.title);
  const ids = (rails: ReturnType<typeof selectGenreRails>, index: number) =>
    rails[index].cards.map((card) => card.series.id);

  it('shows every genre in the catalogue, in the set order, when nothing is saved', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: [], languages: [], filter: 'all' });

    expect(titles(rails)).toEqual(['Romance', 'Family', 'Crime']);
  });

  it('shows a newly published genre with no code change (Title Case from its slug), after the known ones', () => {
    const withNew = [...catalogue, series({ id: 'sol', genre: 'slice-of-life' })];
    const rails = selectGenreRails({ catalogue: withNew, pickedGenres: [], languages: [], filter: 'all' });

    expect(titles(rails)).toEqual(['Romance', 'Family', 'Crime', 'Slice Of Life']);
    expect(deriveGenres(withNew).map((genre) => genre.id)).toEqual(['romance', 'family', 'crime', 'slice-of-life']);
  });

  it('shows one rail per picked genre, in catalogue order (not saved order)', () => {
    const rails = selectGenreRails({
      catalogue,
      pickedGenres: ['crime', 'romance', 'family'],
      languages: [],
      filter: 'all',
    });

    expect(titles(rails)).toEqual(['Romance', 'Family', 'Crime']);
    expect(rails[0].seeAllHref).toEqual(genreHref('romance'));
  });

  it('shows only the filtered genre, even one the user did not pick', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: ['romance'], languages: [], filter: 'crime' });

    expect(titles(rails)).toEqual(['Crime']);
  });

  it('narrows rails to the saved languages', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: ['romance'], languages: ['tamil'], filter: 'all' });

    expect(ids(rails, 0)).toEqual(['r-tamil']);
    expect(rails[0].cards[0].subtitle).toBe('60 eps · Tamil');
  });

  it('falls back to the whole genre when no series matches the languages', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: ['family'], languages: ['bengali'], filter: 'all' });

    expect(ids(rails, 0)).toEqual(['family-hindi']);
  });

  it('draws no rail for a picked genre the catalogue does not have', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: ['comedy'], languages: [], filter: 'all' });

    expect(rails).toEqual([]);
  });
});
