import { useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchSeriesDetail, isKnownSeriesId, SeriesNotFoundError, seriesQueryKey } from '@/features/series/series-detail';

/** 3.1-A: one series with its episodes, progress and related series. Idle for an unknown id. */
export function useSeriesDetail(seriesId: string) {
  const client = useQueryClient();
  const retriesOff = client.getDefaultOptions().queries?.retry === false;
  return useQuery({
    queryKey: seriesQueryKey(seriesId),
    queryFn: () => fetchSeriesDetail({ seriesId }),
    enabled: isKnownSeriesId(seriesId),
    // A series that isn't in the catalogue won't appear on a retry; only network errors are retried.
    retry: (failures, error) => !retriesOff && !(error instanceof SeriesNotFoundError) && failures < 3,
  });
}
