import { MOCK_HOME_FEED } from '@/data/mock-home';
import { clearCatalogueCache, loadCatalogue } from '@/features/catalogue/catalogue';
import { fetchLiveCatalogue, type LiveCatalogue } from '@/features/catalogue/live-catalogue';
import { catalogueSource } from '@/lib/catalogue-source';
import { makeSeries } from '@/test-utils/series';

jest.mock('@/lib/catalogue-source', () => ({ catalogueSource: jest.fn(() => 'live') }));
jest.mock('@/features/catalogue/live-catalogue', () => ({ fetchLiveCatalogue: jest.fn() }));

const source = jest.mocked(catalogueSource);
const fetchLive = jest.mocked(fetchLiveCatalogue);

const live = (title: string): LiveCatalogue => ({
  catalogue: [makeSeries({ id: title, title })],
  banners: [],
  trending: [],
  newReleases: [],
  episodeDetails: {},
});

const T0 = new Date('2026-11-13T12:00:00.000Z').getTime();

describe('loadCatalogue', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: T0 });
    jest.clearAllMocks();
    source.mockReturnValue('live');
    fetchLive.mockImplementation(async () => live('first'));
    clearCatalogueCache();
  });
  afterEach(() => jest.useRealTimers());

  describe('sample mode', () => {
    beforeEach(() => source.mockReturnValue('mock'));

    it('serves the bundled sample data with its episode details and never touches Supabase', async () => {
      const data = await loadCatalogue();
      expect(data.catalogue).toBe(MOCK_HOME_FEED.catalogue);
      expect(data.continueWatching).toBe(MOCK_HOME_FEED.continueWatching);
      expect(data.episodeDetails).toBeDefined();
      expect(fetchLive).not.toHaveBeenCalled();
    });

    it('is not cached (it is already in memory)', async () => {
      await loadCatalogue();
      await loadCatalogue();
      expect(fetchLive).not.toHaveBeenCalled();
    });
  });

  describe('live mode', () => {
    it('reads the live catalogue with no sample "watched" entries', async () => {
      const data = await loadCatalogue();
      expect(data.catalogue.map((series) => series.title)).toEqual(['first']);
      expect(data.continueWatching).toEqual([]);
      expect(data.episodeDetails).toEqual({});
      expect(fetchLive).toHaveBeenCalledTimes(1);
    });

    it('calls inside the 30 s window share one request (even while it is still loading)', async () => {
      const first = loadCatalogue();
      const second = loadCatalogue();
      expect(second).toBe(first);
      await first;
      jest.setSystemTime(T0 + 29_999);
      expect(await loadCatalogue()).toBe(await first);
      expect(fetchLive).toHaveBeenCalledTimes(1);
    });

    it('asks again once 30 s have passed, and shows what was published meanwhile', async () => {
      const before = await loadCatalogue();
      fetchLive.mockImplementation(async () => live('second'));
      jest.setSystemTime(T0 + 30_000);
      const after = await loadCatalogue();
      expect(fetchLive).toHaveBeenCalledTimes(2);
      expect(after).not.toBe(before);
      expect(after.catalogue.map((series) => series.title)).toEqual(['second']);
    });

    it('the window counts from the request that opened it, not from the last call', async () => {
      await loadCatalogue();
      jest.setSystemTime(T0 + 20_000);
      await loadCatalogue();
      jest.setSystemTime(T0 + 31_000);
      await loadCatalogue();
      expect(fetchLive).toHaveBeenCalledTimes(2);
    });

    it('a failed request is not kept: the next call tries again', async () => {
      fetchLive.mockRejectedValueOnce(new Error("Couldn't load series: boom"));
      await expect(loadCatalogue()).rejects.toThrow("Couldn't load series: boom");
      // Same instant, well inside 30 s: the failure must not be served again.
      const retry = await loadCatalogue();
      expect(retry.catalogue.map((series) => series.title)).toEqual(['first']);
      expect(fetchLive).toHaveBeenCalledTimes(2);
    });

    it('everyone waiting on a failing request gets its error', async () => {
      fetchLive.mockRejectedValueOnce(new Error('offline'));
      const first = loadCatalogue();
      const second = loadCatalogue();
      await expect(first).rejects.toThrow('offline');
      await expect(second).rejects.toThrow('offline');
    });

    it('a late failure of an old request does not evict a newer one', async () => {
      let rejectOld: (error: Error) => void = () => undefined;
      fetchLive.mockImplementationOnce(() => new Promise<LiveCatalogue>((_, reject) => (rejectOld = reject)));
      const old = loadCatalogue();
      old.catch(() => undefined);
      clearCatalogueCache();
      const fresh = loadCatalogue();
      rejectOld(new Error('slow failure'));
      await expect(old).rejects.toThrow('slow failure');
      // The fresh request is still the cached one.
      expect(loadCatalogue()).toBe(fresh);
      await fresh;
      expect(fetchLive).toHaveBeenCalledTimes(2);
    });

    it('clearCatalogueCache forces the next call to ask again, inside the window', async () => {
      await loadCatalogue();
      clearCatalogueCache();
      await loadCatalogue();
      expect(fetchLive).toHaveBeenCalledTimes(2);
    });

    it('clearing an empty cache is harmless', () => {
      expect(() => clearCatalogueCache()).not.toThrow();
    });

    it('switching to sample mode ignores a warm live cache', async () => {
      await loadCatalogue();
      source.mockReturnValue('mock');
      expect((await loadCatalogue()).catalogue).toBe(MOCK_HOME_FEED.catalogue);
    });
  });
});
