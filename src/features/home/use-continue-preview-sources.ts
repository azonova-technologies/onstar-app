import { CONTINUE_PREVIEW_EPISODES } from '@/constants/config';
import { useSeriesDetail } from '@/features/series/use-series-detail';
import { episodePlayUrl } from '@/lib/video-source';
import type { EpisodeVideoSource } from '@/types/for-you';

/** Sources for the first few episodes of a series, for the Continue-watching preview. Empty until loaded. */
export function useContinuePreviewSources(seriesId: string | undefined): readonly EpisodeVideoSource[] {
  const detail = useSeriesDetail(seriesId ?? '');
  if (!seriesId || !detail.data) return [];
  return detail.data.episodes
    .filter((episode) => !episode.isLocked)
    .slice(0, CONTINUE_PREVIEW_EPISODES)
    .flatMap((episode) => {
      const url = episodePlayUrl(seriesId, episode.number, episode.streamUid);
      if (!url) return [];
      return [url.includes('.m3u8') ? { hlsUrl: url, mp4Url: null } : { hlsUrl: null, mp4Url: url }];
    });
}
