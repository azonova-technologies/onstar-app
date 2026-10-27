import { sampleSeriesIds } from '@/features/series/series-detail';
import { SeriesScreen } from '@/features/series/SeriesScreen';

/** Static web: one page per sample series, so a direct load or refresh of `/series/[id]` works (3.1-S). */
export function generateStaticParams(): Record<string, string>[] {
  return sampleSeriesIds().map((id) => ({ id }));
}

export default function SeriesRoute() {
  return <SeriesScreen />;
}
