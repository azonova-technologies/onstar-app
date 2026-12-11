import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { PagedTrack } from '@/components/PagedTrack';
import { ErrorState } from '@/components/ui/StateViews';
import { FOR_YOU_COPY } from '@/constants/for-you';
import { SERIES_COPY } from '@/constants/series';
import { Colors } from '@/constants/theme';
import { clampIndex, shouldLoadMore } from '@/features/for-you/feed-navigation';
import { shareSeries } from '@/features/for-you/share-series';
import { useForYouFeed } from '@/features/for-you/use-for-you-feed';
import { useScreenVisible } from '@/features/for-you/use-screen-visible';
import { SeriesDesktop } from '@/features/series/SeriesDesktop';
import { useSeriesDetail } from '@/features/series/use-series-detail';
import { useSeriesNavigation } from '@/features/series/use-series-navigation';
import { useToast } from '@/hooks/use-toast';
import type { ForYouItem } from '@/types/for-you';

const NO_ITEMS: readonly ForYouItem[] = [];

/**
 * Desktop For You: the Series player page itself (back button, 9:16 player, details and episodes
 * on the right), one series at a time. Scrolling (wheel, trackpad, ↑ / ↓) slides to the next
 * series in the feed, which opens on its first, free episode and plays.
 */
export function ForYouDesktop() {
  const isVisible = useScreenVisible();
  const feed = useForYouFeed();
  const [activeIndex, setActiveIndex] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const items = feed.data?.pages.flatMap((page) => page.items) ?? NO_ITEMS;
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = feed;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError && shouldLoadMore(activeIndex, items.length)) fetchNextPage();
  }, [activeIndex, items.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  const step = (delta: -1 | 1) => setActiveIndex((current) => clampIndex(current + delta, items.length));
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height });

  let body = null;
  if (feed.isError && items.length === 0) {
    body = <ErrorState title={FOR_YOU_COPY.errorTitle} body={FOR_YOU_COPY.errorBody} actionLabel={FOR_YOU_COPY.retry} onAction={() => feed.refetch()} />;
  } else if (items.length === 0) {
    body = feed.isPending ? <ActivityIndicator aria-label={FOR_YOU_COPY.loading} color={Colors.dark.text} /> : <ErrorState title={FOR_YOU_COPY.emptyFeed} />;
  } else if (size.height > 0) {
    body = (
      <PagedTrack
        testID="for-you-track"
        index={activeIndex}
        width={size.width}
        height={size.height}
        enabled={isVisible}
        onStep={step}
        // The details panel scrolls itself; only the video area pages.
        ignoreWheelIn='[data-testid="episode-panel"]'
        renderPage={(page, active) => <FeedPage key={items[page].series.id} seriesId={items[page].series.id} active={active && isVisible} onStep={step} width={size.width} />}
      />
    );
  }

  return (
    <View testID="for-you-page" style={styles.page} onLayout={onLayout}>
      {body}
    </View>
  );
}

type FeedPageProps = { seriesId: string; active: boolean; onStep: (step: -1 | 1) => void; width: number };

/** One series of the feed, as the Series page shows it, opening on EP 1 (free). */
function FeedPage({ seriesId, active, onStep, width }: FeedPageProps) {
  const insets = useSafeAreaInsets();
  const nav = useSeriesNavigation();
  const toast = useToast();
  const query = useSeriesDetail(seriesId);
  // Picking another episode stays on this card; it doesn't change the For You address.
  const [episode, setEpisode] = useState(1);

  if (!query.data) return <View style={styles.page} />;
  const detail = query.data;
  const share = async () => {
    const result = await shareSeries(detail.series);
    if (result === 'copied') toast.show(SERIES_COPY.linkCopied);
    if (result === 'failed') toast.show(SERIES_COPY.shareFailed);
  };

  return (
    <View style={styles.page}>
      <SeriesDesktop
        detail={detail}
        episode={episode}
        contentWidth={width}
        isVisible={active}
        // Back (and the breadcrumb) lead home, not to a Back history that the feed never built.
        nav={{ ...nav, back: nav.goHome, setEpisode }}
        onShare={share}
        onComingSoon={(message = SERIES_COPY.subscriptionSoon) => toast.show(message)}
        toast={toast}
        feed={{ active, onStep }}
      />
      {active ? <ComingSoonToast toast={toast} bottomInset={insets.bottom} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Colors.dark.background, alignItems: 'center', justifyContent: 'center' },
});
