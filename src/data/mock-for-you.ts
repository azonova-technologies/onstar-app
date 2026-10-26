import { MOCK_HOME_FEED } from '@/data/mock-home';
import type { EpisodeVideoSource, FeedEpisode } from '@/types/for-you';
import type { Series } from '@/types/home';

/**
 * Static stand-in for the future For You API. Only `fetchForYouFeed()` reads this file.
 * Series come from the Home sample catalogue; each gets an EP 1 video.
 *
 * Clips (Mixkit licence: free for commercial use, no attribution needed):
 * - 101627: vertical 720×1280, 13.5 s
 * - 101411: landscape 1280×720, 9.7 s (cropped to fill the 9:16 card)
 * HLS: Mux's public test stream, so the HLS path (native, Safari, hls.js) is exercised.
 */
const VERTICAL_CLIP = require('../../assets/videos/mixkit-101627-vertical-720.mp4') as number;
const LANDSCAPE_CLIP = require('../../assets/videos/mixkit-101411-landscape-720.mp4') as number;
const MUX_TEST_HLS = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';

const verticalClip: EpisodeVideoSource = { hlsUrl: null, mp4Url: VERTICAL_CLIP };
const landscapeClip: EpisodeVideoSource = { hlsUrl: null, mp4Url: LANDSCAPE_CLIP };
const hlsWithFallback: EpisodeVideoSource = { hlsUrl: MUX_TEST_HLS, mp4Url: VERTICAL_CLIP };

const SOURCES: Record<string, { source: EpisodeVideoSource; durationSeconds: number }> = {
  'ceo-secret-bride': { source: verticalClip, durationSeconds: 14 },
  'monsoon-hearts': { source: landscapeClip, durationSeconds: 10 },
  'return-of-the-heiress': { source: hlsWithFallback, durationSeconds: 596 },
  'badla-second-wife': { source: verticalClip, durationSeconds: 14 },
  'saas-vs-bahu': { source: landscapeClip, durationSeconds: 10 },
  'ghar-wapsi': { source: verticalClip, durationSeconds: 14 },
  'midnight-witness': { source: landscapeClip, durationSeconds: 10 },
  'kolkata-files': { source: hlsWithFallback, durationSeconds: 596 },
  'naagins-promise': { source: verticalClip, durationSeconds: 14 },
  'reborn-queen': { source: landscapeClip, durationSeconds: 10 },
  'shaadi-ka-jugaad': { source: verticalClip, durationSeconds: 14 },
  'bengaluru-roommates': { source: landscapeClip, durationSeconds: 10 },
  'underworld-queen': { source: verticalClip, durationSeconds: 14 },
  'chennai-cold-case': { source: hlsWithFallback, durationSeconds: 596 },
  'last-maharani': { source: landscapeClip, durationSeconds: 10 },
  'peshwas-daughter': { source: verticalClip, durationSeconds: 14 },
};

/** Every series that has an EP 1 video, in the feed's default (unpersonalised) order. */
export const MOCK_FOR_YOU_SERIES: readonly Series[] = MOCK_HOME_FEED.catalogue.filter((series) => series.id in SOURCES);

export function mockFirstEpisode(seriesId: string): FeedEpisode {
  const entry = SOURCES[seriesId] ?? { source: verticalClip, durationSeconds: 14 };
  return { seriesId, number: 1, posterUrl: null, ...entry };
}
