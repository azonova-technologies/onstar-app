import { MOCK_EPISODE_DETAILS } from '@/data/mock-episodes';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { fetchLiveCatalogue } from '@/features/catalogue/live-catalogue';
import { catalogueSource } from '@/lib/catalogue-source';
import type { ContinueWatchingItem, HomeBanner, Series } from '@/types/home';
import type { EpisodeDetails } from '@/types/series';

/** What every catalogue screen reads: one shape whether it comes from Supabase or the sample files. */
export type CatalogueData = {
  catalogue: readonly Series[];
  banners: readonly HomeBanner[];
  trending: readonly Series[];
  newReleases: readonly Series[];
  /** Sample "watched" entries (sample mode only). Live mode starts empty; saved progress fills it. */
  continueWatching: readonly ContinueWatchingItem[];
  episodeDetails: Readonly<Record<string, Readonly<Record<number, EpisodeDetails>>>>;
};

/** A published change in the admin shows up within this long (and at once on a page reload). */
const CACHE_MS = 30_000;

let cached: { at: number; data: Promise<CatalogueData> } | null = null;

export function clearCatalogueCache(): void {
  cached = null;
}

function mockCatalogue(): CatalogueData {
  return { ...MOCK_HOME_FEED, episodeDetails: MOCK_EPISODE_DETAILS };
}

async function liveCatalogue(): Promise<CatalogueData> {
  const live = await fetchLiveCatalogue();
  return { ...live, continueWatching: [] };
}

/**
 * The single place the catalogue is read. Home, For You, Series, Player, Search and Genre all go
 * through it, so they always agree. Calls within 30 s share one request; a failed request is not kept.
 */
export function loadCatalogue(): Promise<CatalogueData> {
  if (catalogueSource() === 'mock') return Promise.resolve(mockCatalogue());
  const now = Date.now();
  if (cached && now - cached.at < CACHE_MS) return cached.data;
  const data = liveCatalogue();
  cached = { at: now, data };
  data.catch(() => {
    if (cached?.data === data) cached = null;
  });
  return data;
}
