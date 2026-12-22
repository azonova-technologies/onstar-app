import { clearCatalogueCache, loadCatalogue } from '@/features/catalogue/catalogue';
import { fetchSeriesDetail } from '@/features/series/series-detail';
import { catalogueSource } from '@/lib/catalogue-source';
import { episodePlayUrl } from '@/lib/video-source';

/**
 * The LIVE path end to end, without a network: `loadCatalogue` → `fetchLiveCatalogue` → a fake
 * PostgREST client that serves pages of rows like Supabase does (at most 1000 per response).
 * Covers commit #70's area: paging past 1000 rows, the playable-EP1 gate, and the Player's play URL.
 */
jest.mock('@/lib/catalogue-source', () => ({ catalogueSource: jest.fn(() => 'live') }));

type Row = Record<string, unknown>;
type Call = { table: string; filters: [string, unknown][]; orders: string[]; range: [number, number] };

const calls: Call[] = [];
const tables: Record<string, Row[]> = { series: [], episodes: [] };
let failTable: string | null = null;

/** Enough of the PostgREST builder for `fetchLiveCatalogue`: select / eq / order / range, awaited like a promise. */
function mockFrom(table: string) {
  const call: Call = { table, filters: [], orders: [], range: [0, 0] };
  const builder = {
    select: () => builder,
    eq: (column: string, value: unknown) => {
      call.filters.push([column, value]);
      return builder;
    },
    order: (column: string) => {
      call.orders.push(column);
      return builder;
    },
    range: (from: number, to: number) => {
      call.range = [from, to];
      calls.push(call);
      if (failTable === table) return Promise.resolve({ data: null, error: { message: 'permission denied' } });
      return Promise.resolve({ data: (tables[table] ?? []).slice(from, to + 1), error: null });
    },
  };
  return builder;
}
// babel-jest cannot run the `import('@/lib/supabase')` inside `fetchLiveCatalogue`, so everything else
// stays real and only the client it loads is replaced (through its `getClient` argument).
jest.mock('@/features/catalogue/live-catalogue', () => {
  const actual = jest.requireActual<typeof import('@/features/catalogue/live-catalogue')>('@/features/catalogue/live-catalogue');
  return {
    ...actual,
    fetchLiveCatalogue: (now?: Date) => actual.fetchLiveCatalogue(now, async () => ({ from: (table: string) => mockFrom(table) }) as never),
  };
});

const seriesRow = (id: string, over: Row = {}): Row => ({
  id,
  title: `Title ${id}`,
  hook: 'Hook',
  synopsis: 'Synopsis',
  genre: 'romance',
  language: 'hindi',
  run_status: 'ongoing',
  planned_episodes: null,
  free_episode_count: 3,
  poster_url: null,
  banner_url: null,
  hero_position: null,
  trending_rank: null,
  tags: [],
  cast_members: [],
  published_at: '2026-11-12T08:00:00Z',
  like_count: 0,
  ...over,
});
const episodeRow = (seriesId: string, position: number, over: Row = {}): Row => ({
  series_id: seriesId,
  position,
  title: `EP ${position}`,
  cliffhanger: null,
  stream_uid: `uid-${seriesId}-${position}`,
  duration_seconds: 60,
  thumbnail_url: null,
  ...over,
});

const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id);
const callsFor = (table: string) => calls.filter((call) => call.table === table);

describe('live catalogue (loadCatalogue → Supabase)', () => {
  const customerCode = process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE;

  beforeEach(() => {
    calls.length = 0;
    tables.series = [];
    tables.episodes = [];
    failTable = null;
    jest.mocked(catalogueSource).mockReturnValue('live');
    process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE = 'testcode';
    clearCatalogueCache();
  });

  afterAll(() => {
    if (customerCode === undefined) delete process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE;
    else process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE = customerCode;
  });

  describe('what it asks for', () => {
    it('only live series, and only published, ready episodes, in a stable order', async () => {
      await loadCatalogue();
      const [series] = callsFor('series');
      const [episodes] = callsFor('episodes');
      expect(series?.filters).toEqual([['status', 'live']]);
      expect(series?.orders).toEqual(['id']);
      expect(episodes?.filters).toEqual([
        ['is_published', true],
        ['video_status', 'ready'],
      ]);
      expect(episodes?.orders).toEqual(['series_id', 'position']);
    });

    it('is the live data with no sample "watched" entries', async () => {
      tables.series = [seriesRow('a')];
      tables.episodes = [episodeRow('a', 1)];
      const data = await loadCatalogue();
      expect(ids(data.catalogue)).toEqual(['a']);
      expect(data.continueWatching).toEqual([]);
    });
  });

  describe('paging past 1000 rows (PostgREST caps one response)', () => {
    it('reads every page of series and episodes: nothing past row 1000 is dropped', async () => {
      const count = 1203;
      tables.series = Array.from({ length: count }, (_, index) => seriesRow(`s-${String(index).padStart(4, '0')}`));
      tables.episodes = tables.series.flatMap((row) => [episodeRow(row.id as string, 1), episodeRow(row.id as string, 2)]);

      const data = await loadCatalogue();

      expect(data.catalogue).toHaveLength(count);
      expect(data.catalogue.every((series) => series.releasedEpisodeCount === 2)).toBe(true);
      // The last series (row 1203 of the first table, row 2406 of the second) made it in.
      expect(ids(data.catalogue)).toContain('s-1202');
      expect(callsFor('series').map((call) => call.range)).toEqual([
        [0, 999],
        [1000, 1999],
      ]);
      expect(callsFor('episodes').map((call) => call.range)).toEqual([
        [0, 999],
        [1000, 1999],
        [2000, 2999],
      ]);
    });

    it('exactly 1000 rows needs one more (empty) page to know it is the end', async () => {
      tables.series = Array.from({ length: 1000 }, (_, index) => seriesRow(`s-${index}`));
      tables.episodes = tables.series.map((row) => episodeRow(row.id as string, 1));
      const data = await loadCatalogue();
      expect(data.catalogue).toHaveLength(1000);
      expect(callsFor('series').map((call) => call.range)).toEqual([
        [0, 999],
        [1000, 1999],
      ]);
    });

    it('an episode on a later page still counts for its series', async () => {
      // 1000 filler episodes first (series z-…), then EP 1 of series "a"... sorted by series_id, so use ids that sort last.
      tables.series = [seriesRow('zeta')];
      tables.episodes = [
        ...Array.from({ length: 1000 }, (_, index) => episodeRow('filler', index + 1)),
        episodeRow('zeta', 1),
      ];
      const data = await loadCatalogue();
      expect(ids(data.catalogue)).toEqual(['zeta']);
    });
  });

  describe('the playable-EP1 gate', () => {
    it('hides a series whose EP 1 has no video, even when later episodes are ready', async () => {
      tables.series = [seriesRow('ok'), seriesRow('no-ep1'), seriesRow('no-video')];
      tables.episodes = [
        episodeRow('ok', 1),
        episodeRow('no-ep1', 2),
        episodeRow('no-ep1', 3),
        episodeRow('no-video', 1, { stream_uid: null }),
        episodeRow('no-video', 2),
      ];
      const data = await loadCatalogue();
      expect(ids(data.catalogue)).toEqual(['ok']);
      expect(Object.keys(data.episodeDetails)).toEqual(['ok']);
    });

    it('shows only the unbroken run from EP 1: EP 4 ready without EP 3 is held back', async () => {
      tables.series = [seriesRow('gap')];
      tables.episodes = [episodeRow('gap', 1), episodeRow('gap', 2), episodeRow('gap', 4)];
      const data = await loadCatalogue();
      expect(data.catalogue[0]?.releasedEpisodeCount).toBe(2);
      expect(Object.keys(data.episodeDetails.gap ?? {})).toEqual(['1', '2']);
    });

    it('a series with no episodes at all is not shown', async () => {
      tables.series = [seriesRow('empty')];
      const data = await loadCatalogue();
      expect(data.catalogue).toEqual([]);
      expect(data.banners).toEqual([]);
      expect(data.trending).toEqual([]);
    });

    it('banners and trending only list series that passed the gate', async () => {
      tables.series = [
        seriesRow('ok', { hero_position: 1, trending_rank: 1 }),
        seriesRow('hidden', { hero_position: 2, trending_rank: 2 }),
      ];
      tables.episodes = [episodeRow('ok', 1)];
      const data = await loadCatalogue();
      expect(data.banners.map((banner) => banner.series.id)).toEqual(['ok']);
      expect(ids(data.trending)).toEqual(['ok']);
    });
  });

  describe('failures', () => {
    it('a failing table names itself, and the next call retries instead of serving the failure', async () => {
      tables.series = [seriesRow('a')];
      tables.episodes = [episodeRow('a', 1)];
      failTable = 'episodes';
      await expect(loadCatalogue()).rejects.toThrow("Couldn't load episodes: permission denied");
      failTable = null;
      expect(ids((await loadCatalogue()).catalogue)).toEqual(['a']);
    });
  });

  describe('the play URL the Player gets (episodePlayUrl)', () => {
    beforeEach(() => {
      tables.series = [seriesRow('a')];
      tables.episodes = [episodeRow('a', 1), episodeRow('a', 2, { stream_uid: null }), episodeRow('a', 3)];
    });

    it('a playable episode plays its Stream HLS playlist', async () => {
      const detail = await fetchSeriesDetail({ seriesId: 'a' });
      const [first] = detail.episodes;
      expect(first?.streamUid).toBe('uid-a-1');
      expect(episodePlayUrl('a', 1, first?.streamUid)).toBe('https://customer-testcode.cloudflarestream.com/uid-a-1/manifest/video.m3u8');
    });

    it('the run stops at the episode without a video, so the Player never gets a slot for it', async () => {
      const detail = await fetchSeriesDetail({ seriesId: 'a' });
      expect(detail.episodes.map((episode) => episode.number)).toEqual([1]);
    });

    it('live mode without a video id is null, never a sample clip', () => {
      expect(episodePlayUrl('a', 2, null)).toBeNull();
      expect(episodePlayUrl('a', 2, undefined)).toBeNull();
    });

    it('with a video id but no customer code it is null too (the error state, not a wrong clip)', () => {
      delete process.env.EXPO_PUBLIC_STREAM_CUSTOMER_CODE;
      expect(episodePlayUrl('a', 1, 'uid-a-1')).toBeNull();
    });

    it('sample mode still plays a reference clip when there is no video id', () => {
      jest.mocked(catalogueSource).mockReturnValue('mock');
      expect(episodePlayUrl('a', 2, null)).toContain('.mp4');
    });
  });
});
