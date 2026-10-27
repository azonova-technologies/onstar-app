import { HOME_COPY, HOME_RAIL_IDS } from '@/constants/home';
import { collectionHref, genreHref } from '@/constants/routes';
import { GENRES } from '@/constants/taste-picker';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import {
  buildFixedRails,
  fetchHomeFeed,
  genreLabel,
  genreMeta,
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
    await expect(fetchHomeFeed()).resolves.toBe(MOCK_HOME_FEED);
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
    const item = series({ genre: 'revenge', episodeCount: 80, language: 'english', status: 'ongoing' });
    expect(genreMeta(item)).toBe('Revenge · 80 eps');
    expect(heroMeta(item)).toBe('80 episodes · Revenge · English · Ongoing');
  });
});

describe('buildFixedRails', () => {
  it('builds Continue watching, Trending and New releases in wireframe order', () => {
    const rails = buildFixedRails(MOCK_HOME_FEED);

    expect(rails.map((rail) => rail.title)).toEqual([HOME_COPY.continueWatching, HOME_COPY.trending, HOME_COPY.newReleases]);
    expect(rails[0].seeAllHref).toEqual(collectionHref(HOME_RAIL_IDS.continueWatching));
  });

  it('shows episode progress on Continue watching', () => {
    const watched = series({ id: 'a', episodeCount: 60 });
    const [rail] = buildFixedRails({
      ...EMPTY_FEED,
      continueWatching: [{ series: watched, lastWatched: { seriesId: 'a', number: 12 } }],
    });

    expect(rail.cards[0]).toMatchObject({ subtitle: 'EP 12 / 60', progress: 0.2 });
  });

  it('caps progress at 1 and survives a zero episode count', () => {
    const [rail] = buildFixedRails({
      ...EMPTY_FEED,
      continueWatching: [
        { series: series({ id: 'a', episodeCount: 10 }), lastWatched: { seriesId: 'a', number: 12 } },
        { series: series({ id: 'b', episodeCount: 0 }), lastWatched: { seriesId: 'b', number: 1 } },
      ],
    });

    expect(rail.cards.map((card) => card.progress)).toEqual([1, 0]);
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

  it('shows every genre, in catalogue order, when nothing is saved', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: [], languages: [], filter: 'all' });

    expect(titles(rails)).toEqual(GENRES.map((genre) => genre.label));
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

  it('keeps a genre with no series as an empty rail', () => {
    const rails = selectGenreRails({ catalogue, pickedGenres: ['comedy'], languages: [], filter: 'all' });

    expect(rails).toHaveLength(1);
    expect(rails[0].cards).toEqual([]);
  });
});
