import { MOCK_HOME_FEED } from '@/data/mock-home';
import { REFERENCE_VIDEO_FILES, videoBaseUrl } from '@/lib/video-source';
import type { EpisodeVideoSource, FeedEpisode } from '@/types/for-you';
import type { Series } from '@/types/home';

/**
 * Static stand-in for the future For You API. Only `fetchForYouFeed()` reads this file.
 * Series come from the Home sample catalogue; each gets an EP 1 video.
 *
 * Video: the local dev server only. No clip is bundled or committed.
 */
type Clip = 'vertical' | 'landscape' | 'long';

/** Sample mode only: clips come from the local dev video server (`npm run videos`, a folder outside the repo). */
const CLIP_FILE: Record<Clip, string> = {
  vertical: REFERENCE_VIDEO_FILES[0],
  landscape: REFERENCE_VIDEO_FILES[1],
  long: REFERENCE_VIDEO_FILES[0],
};
const CLIP_SECONDS: Record<Clip, number> = { vertical: 14, landscape: 10, long: 14 };

const sourceFor = (clip: Clip): EpisodeVideoSource => ({ hlsUrl: null, mp4Url: `${videoBaseUrl()}/${CLIP_FILE[clip]}` });

const SOURCES: Record<string, Clip> = {
  'ceo-secret-bride': 'vertical',
  'monsoon-hearts': 'landscape',
  'return-of-the-heiress': 'long',
  'badla-second-wife': 'vertical',
  'saas-vs-bahu': 'landscape',
  'ghar-wapsi': 'vertical',
  'midnight-witness': 'landscape',
  'kolkata-files': 'long',
  'naagins-promise': 'vertical',
  'reborn-queen': 'landscape',
  'shaadi-ka-jugaad': 'vertical',
  'bengaluru-roommates': 'landscape',
  'underworld-queen': 'vertical',
  'chennai-cold-case': 'long',
  'last-maharani': 'landscape',
  'peshwas-daughter': 'vertical',
};

/** Every series that has an EP 1 video, in the feed's default (unpersonalised) order. */
export const MOCK_FOR_YOU_SERIES: readonly Series[] = MOCK_HOME_FEED.catalogue.filter((series) => series.id in SOURCES);

export function mockFirstEpisode(seriesId: string): FeedEpisode {
  const clip = SOURCES[seriesId] ?? 'vertical';
  return { seriesId, number: 1, posterUrl: null, source: sourceFor(clip), durationSeconds: CLIP_SECONDS[clip] };
}
