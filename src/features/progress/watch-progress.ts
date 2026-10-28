import { useWatchProgressStore, waitForProgressHydration } from '@/features/progress/watch-progress-store';
import type { HistoryHiddenMap, SaveWatchProgressInput, WatchProgressMap, WatchProgressRecord } from '@/types/progress';

/**
 * Data entry points for watch progress (3.2 §1.4). Today they read and write the device store;
 * later only these bodies become the Supabase `upsert_watch_progress` RPC / `watch_progress` select.
 */
export async function saveWatchProgress(input: SaveWatchProgressInput): Promise<void> {
  await waitForProgressHydration();
  useWatchProgressStore.getState().save(input);
}

/** This viewer's record for one series, or null when they haven't watched it on this device. */
export async function getWatchProgress(seriesId: string): Promise<WatchProgressRecord | null> {
  await waitForProgressHydration();
  return useWatchProgressStore.getState().records[seriesId] ?? null;
}

/** Every saved record (Home's Continue watching and the Series page merge these over the sample). */
export async function getAllWatchProgress(): Promise<WatchProgressMap> {
  await waitForProgressHydration();
  return useWatchProgressStore.getState().records;
}

/** Synchronous read of the record already loaded (the saver's quick-swipe guard). Null before hydration. */
export function peekWatchProgress(seriesId: string): WatchProgressRecord | null {
  return useWatchProgressStore.getState().records[seriesId] ?? null;
}

// ── History (5.2-E) ─────────────────────────────────────────────────────────
// Later: `hidden_at` on `watch_progress` (5.2 §8). Removing only marks the row; progress stays.

/** Series removed from History, as of now (Home's Continue watching skips them too). */
export async function getHistoryHidden(): Promise<HistoryHiddenMap> {
  await waitForProgressHydration();
  return useWatchProgressStore.getState().hidden;
}

/** Live: History redraws the moment a row is removed or put back. */
export function useHistoryHidden(): HistoryHiddenMap {
  return useWatchProgressStore((state) => state.hidden);
}

export function hideFromHistory(seriesIds: readonly string[], now?: Date): void {
  useWatchProgressStore.getState().hide(seriesIds, now);
}

export function unhideFromHistory(seriesIds: readonly string[]): void {
  useWatchProgressStore.getState().unhide(seriesIds);
}
