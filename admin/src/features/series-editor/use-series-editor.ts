import { useQuery } from '@tanstack/react-query';

import { SERIES_OVERVIEW_KEY } from '../series-list/use-series-overview';
import { hasPendingReplacement, type EditorEpisode } from './editor-rules';
import { fetchEpisodes, fetchSeries } from './series-api';

export const seriesKey = (id: string) => ['admin-series', id] as const;
export const episodesKey = (id: string) => ['admin-episodes', id] as const;
export { SERIES_OVERVIEW_KEY };

/** Same staleness as the series list: fresh for 30 s, refetched on window focus. */
export function useSeries(id: string | undefined) {
  return useQuery({
    queryKey: seriesKey(id ?? ''),
    enabled: id !== undefined,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: () => fetchSeries(id ?? ''),
  });
}

const POLL_MS = 5_000;

/**
 * Same staleness, plus a 5 s poll while any episode is uploading or processing: the Stream webhook writes
 * the result to the database, and polling needs no realtime publication (see the report, decision).
 */
export function useEpisodes(id: string | undefined) {
  return useQuery({
    queryKey: episodesKey(id ?? ''),
    enabled: id !== undefined,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: (): Promise<EditorEpisode[]> => fetchEpisodes(id ?? ''),
    refetchInterval: (query) => {
      const rows = query.state.data;
      return rows?.some((e) => e.video_status === 'uploading' || e.video_status === 'processing' || hasPendingReplacement(e, new Date())) ? POLL_MS : false;
    },
  });
}
