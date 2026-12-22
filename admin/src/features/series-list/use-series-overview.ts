import { useQuery } from '@tanstack/react-query';

import { fetchAllPages } from '../../lib/paging';
import { supabase } from '../../lib/supabase';
import { toOverviewRow, type OverviewRow } from './series-rules';

export const SERIES_OVERVIEW_KEY = ['admin-series-overview'] as const;

/** One query against `admin_series_overview`. Fresh for 30 s, refetched when the window regains focus. */
export function useSeriesOverview() {
  return useQuery({
    queryKey: SERIES_OVERVIEW_KEY,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<OverviewRow[]> => {
      const data = await fetchAllPages((from, to) => supabase.from('admin_series_overview').select('*').order('id').range(from, to));
      return data.map(toOverviewRow).filter((row): row is OverviewRow => row !== null);
    },
  });
}
