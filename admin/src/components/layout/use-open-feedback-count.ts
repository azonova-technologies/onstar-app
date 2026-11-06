import { useQuery } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

export const OPEN_FEEDBACK_COUNT_KEY = ['feedback-open-count'] as const;

/** Tickets change slowly, so one cheap count a minute is plenty (no realtime, no 5 s polling). */
export const BADGE_REFRESH_MS = 60_000;

/**
 * Live count of feedback rows that are still new or open (the Support tickets badge). Kept fresh by a
 * 60 s poll (paused while the tab is hidden), a refetch on window focus, and an invalidation whenever
 * the Support tickets screen saves a status change.
 */
export function useOpenFeedbackCount() {
  return useQuery({
    queryKey: OPEN_FEEDBACK_COUNT_KEY,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchInterval: BADGE_REFRESH_MS,
    refetchIntervalInBackground: false,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from('feedback')
        .select('id', { count: 'exact', head: true })
        .in('status', ['new', 'open']);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });
}
