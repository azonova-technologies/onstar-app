import { useQuery } from '@tanstack/react-query';

import { fetchSeriesDetail, isKnownSeriesId, seriesQueryKey } from '@/features/series/series-detail';

/** 3.1-A: one series with its episodes, progress and related series. Idle for an unknown id. */
export function useSeriesDetail(seriesId: string) {
  return useQuery({
    queryKey: seriesQueryKey(seriesId),
    queryFn: () => fetchSeriesDetail({ seriesId }),
    enabled: isKnownSeriesId(seriesId),
  });
}
