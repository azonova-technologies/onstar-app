import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';

import { HISTORY_COPY, HISTORY_LAYOUT } from '@/constants/history';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { MY_LIST_LAYOUT } from '@/constants/my-list';
import { Spacing, Fonts } from '@/constants/theme';
import { HistoryEmpty } from '@/features/history/HistoryEmpty';
import { HistoryRow } from '@/features/history/HistoryRow';
import type { HistoryState } from '@/features/history/use-history';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

type HistoryListProps = {
  history: HistoryState;
  contentWidth: number;
  gutter: number;
  wide: boolean;
  /** The grid's poster width (from My List), so desktop rows use the same poster size as the rest of the site. */
  posterWidth: number;
};

/**
 * The History segment (wireframe 5.2): full-width rows on phones; on desktop a list of up to
 * 720 px under the segments (5.2-K). Fixed row heights, so long histories stay cheap (5.2-L).
 */
export function HistoryList({ history, contentWidth, gutter, wide, posterWidth }: HistoryListProps) {
  const theme = useTheme();
  // Unknown yet → treated as reduced (no spring before the OS answers).
  const reducedMotion = useReducedMotion() !== false;
  // Rows use the same poster size as the app's grids and rails (the grid card width), phones and
  // desktop alike; each row keeps its legacy vertical slack over the thumbnail.
  const thumbWidth = posterWidth;
  const thumbHeight = Math.round(posterWidth / HOME_LAYOUT.posterAspectRatio);
  const rowHeight = wide
    ? thumbHeight + (HISTORY_LAYOUT.wideRowHeight - HISTORY_LAYOUT.wideThumbHeight)
    : thumbHeight + (HISTORY_LAYOUT.rowHeight - HISTORY_LAYOUT.thumbHeight);
  // Phones: rows and separators run the full width (wireframe); desktop: capped inside the gutter.
  const rowWidth = wide ? Math.min(HISTORY_LAYOUT.wideMaxWidth, contentWidth - gutter * 2) : contentWidth;
  const rowPadding = wide ? HISTORY_LAYOUT.widePaddingHorizontal : gutter;

  if (history.isPending) {
    return (
      <View style={styles.message}>
        <ActivityIndicator aria-label={HISTORY_COPY.loading} color={theme.text} />
      </View>
    );
  }
  if (history.isError) {
    return (
      <View style={[styles.message, { width: contentWidth, paddingHorizontal: gutter }]}>
        <Text role="alert" style={[styles.bodyText, { color: theme.textSecondary }]}>
          {HOME_COPY.errorBody}
        </Text>
        <OnboardingButton label={HOME_COPY.retry} variant="secondary" onPress={() => history.refetch()} />
      </View>
    );
  }

  return (
    <FlatList
      testID="history-list"
      aria-label={HISTORY_COPY.listLabel}
      style={styles.list}
      contentContainerStyle={[styles.content, { width: contentWidth, paddingHorizontal: wide ? gutter : 0 }]}
      data={history.items}
      keyExtractor={(item) => item.series.id}
      getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
      // Scrolling closes an open row (5.2-E).
      onScrollBeginDrag={history.closeSwipe}
      extraData={history.now}
      renderItem={({ item }) => (
        <HistoryRow
          item={item}
          now={history.now}
          width={rowWidth}
          padding={rowPadding}
          thumbWidth={thumbWidth}
          thumbHeight={thumbHeight}
          rowHeight={rowHeight}
          isOpen={history.openId === item.series.id}
          onOpenChange={history.setRowOpen}
          onSwipeStart={history.swipeStarted}
          onOpen={history.open}
          onRemove={history.remove}
          reducedMotion={reducedMotion}
          rowRef={history.registerRow}
        />
      )}
      ListEmptyComponent={<HistoryEmpty onGoHome={history.goHome} headingRef={history.emptyHeadingRef} />}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    alignSelf: 'stretch',
  },
  content: {
    alignSelf: 'center',
    paddingBottom: Spacing.five,
  },
  message: {
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  bodyText: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
});
