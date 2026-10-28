import type { SavedSeriesMeta } from '@/types/my-list';

/**
 * First-run sample My List (5.1-N): what the saves store starts with until the viewer saves or
 * unsaves anything (then their own list is stored and this is never read again). Newest first, so
 * the grid shows every status: in progress, not started, new episodes and finished.
 * Progress for these comes from the shared sample in `mock-home.ts` (Continue watching).
 */
export const MOCK_SAVED_SERIES: Readonly<Record<string, SavedSeriesMeta>> = {
  'ceo-secret-bride': { savedAt: '2026-10-27T18:00:00.000Z', seenReleasedCount: 60 },
  'monsoon-hearts': { savedAt: '2026-10-27T17:00:00.000Z', seenReleasedCount: 20 },
  'badla-second-wife': { savedAt: '2026-10-27T16:00:00.000Z', seenReleasedCount: 30 },
  'reborn-queen': { savedAt: '2026-10-27T15:00:00.000Z', seenReleasedCount: 90 },
  // Saved when 10 episodes were out and watched all 10; 12 are out now → "New EPs".
  'bengaluru-roommates': { savedAt: '2026-10-27T14:00:00.000Z', seenReleasedCount: 10 },
  'ghar-wapsi': { savedAt: '2026-10-27T13:00:00.000Z', seenReleasedCount: 45 },
};
