import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, FlatList, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { PanelBackLink } from '@/components/PanelBackLink';
import { PANEL_BACK_COPY } from '@/constants/app-nav';
import { SeriesCard } from '@/components/SeriesCard';
import { GENRE_COPY, GENRE_LAYOUT } from '@/constants/genre';
import { HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { GridHeader } from '@/features/genre/GridHeader';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import type { TopNavId } from '@/types/app-nav';
import type { GridResults } from '@/types/genre';

type EmptyState = {
  message: string;
  /** e.g. "Show popular" when a sort leaves nothing. */
  action?: { label: string; onPress: () => void };
};

type SeriesGridScreenProps = {
  title: string;
  /** Top-bar link shown as current on desktop. */
  activeNav: TopNavId;
  results: GridResults;
  empty: EmptyState;
  /** Sort chips (genre pages); See all passes nothing. */
  controls?: ReactNode;
  /** Above the title, drawn to the grid's inner width (Categories: Browse genres). */
  lead?: (innerWidth: number) => ReactNode;
  /** Drawn inside an overlay panel (Categories): no top bar or breadcrumb of its own; the title is a section heading. */
  inPanel?: boolean;
  /** In a panel: a "‹ Back" link above the title (Genre, View all). Categories is a top-bar tab and has none. */
  panelBack?: boolean;
  onOpenSeries: (seriesId: string) => void;
  onBack: () => void;
  onSearch: () => void;
  onHome: () => void;
};

/** Columns that fit: 3 on phones; on desktop as many ≥ 120 px posters as fit, 3–7 (decision J). */
export function gridColumns(innerWidth: number, isWide: boolean): number {
  if (!isWide) return GENRE_LAYOUT.mobileColumns;
  const fit = Math.floor((innerWidth + HOME_LAYOUT.cardGap) / (GENRE_LAYOUT.minWidePosterWidth + HOME_LAYOUT.cardGap));
  return Math.min(GENRE_LAYOUT.maxColumns, Math.max(GENRE_LAYOUT.mobileColumns, fit));
}

/**
 * Wireframe 2.5 layout, shared by `/genre/[id]` and Home's "See all" (`/collection/[id]`).
 * Phones: back · title · search bar, then the 3-column grid. Desktop: top bar, breadcrumb,
 * visible title, more columns. Pages of 30 load as the end comes near.
 */
export function SeriesGridScreen({
  title,
  activeNav,
  results,
  empty,
  controls,
  lead,
  inPanel = false,
  panelBack = false,
  onOpenSeries,
  onBack,
  onSearch,
  onHome,
}: SeriesGridScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();

  const announcement = results.isSettled ? (results.total > 0 ? GENRE_COPY.seriesCount(results.total) : empty.message) : '';
  useEffect(() => {
    if (announcement && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  // Width is unknown until the web page hydrates: show only the loading shell (2.1 rule).
  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={GENRE_COPY.loading(title)} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  const innerWidth = contentWidth - gutter * 2;
  const columns = gridColumns(innerWidth, isWide);
  const cardWidth = Math.floor((innerWidth - HOME_LAYOUT.cardGap * (columns - 1)) / columns);
  const column = { width: contentWidth, paddingHorizontal: gutter };

  const renderEmpty = () => {
    if (results.isError) {
      return (
        <View style={styles.message}>
          <Text role="heading" aria-level={2} style={[styles.messageTitle, { color: theme.text }]}>
            {GENRE_COPY.errorTitle(title)}
          </Text>
          <Text role="alert" style={[styles.messageBody, { color: theme.textSecondary }]}>
            {GENRE_COPY.errorBody}
          </Text>
          <OnboardingButton label={GENRE_COPY.retry} variant="secondary" onPress={results.refetch} />
        </View>
      );
    }
    if (results.isSettled) {
      return (
        <View style={styles.message}>
          <Text style={[styles.messageBody, { color: theme.textSecondary }]}>{empty.message}</Text>
          {empty.action ? (
            <OnboardingButton label={empty.action.label} variant="secondary" onPress={empty.action.onPress} />
          ) : null}
        </View>
      );
    }
    return (
      <View style={styles.loading}>
        <ActivityIndicator aria-label={GENRE_COPY.loading(title)} color={theme.text} />
      </View>
    );
  };

  const renderFooter = () => {
    if (results.isFetchNextPageError) {
      return (
        <View style={styles.message}>
          <Text role="alert" style={[styles.messageBody, { color: theme.textSecondary }]}>
            {GENRE_COPY.nextPageError}
          </Text>
          <OnboardingButton label={GENRE_COPY.retry} variant="secondary" onPress={results.fetchNextPage} />
        </View>
      );
    }
    if (results.isFetchingNextPage) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator aria-label={GENRE_COPY.loadingMore} color={theme.text} />
        </View>
      );
    }
    return null;
  };

  const loadMore = () => {
    if (results.hasNextPage && !results.isFetching && !results.isFetchNextPageError) results.fetchNextPage();
  };

  const listHeader = (
    <View style={styles.listHeader}>
      {inPanel && panelBack ? <PanelBackLink label={PANEL_BACK_COPY.back} onPress={onBack} /> : null}
      {lead?.(innerWidth)}
      {isWide ? (
        <>
          {inPanel ? null : <Breadcrumb current={title} onHome={onHome} />}
          <Text role="heading" aria-level={inPanel ? 2 : 1} style={[styles.wideTitle, { color: theme.text }]}>
            {title}
          </Text>
        </>
      ) : null}
      {controls}
    </View>
  );

  const grid = (
    <>
      <FlatList
        // A new column count needs a fresh list (React Native can't change numColumns in place).
        key={`grid-${columns}`}
        testID="series-grid"
        style={styles.list}
        contentContainerStyle={[styles.listContent, column, { paddingBottom: insets.bottom + Spacing.four }]}
        data={results.cards}
        numColumns={columns}
        keyExtractor={(card) => card.series.id}
        columnWrapperStyle={styles.row}
        ItemSeparatorComponent={RowGap}
        renderItem={({ item }) => <SeriesCard card={item} width={cardWidth} onPress={onOpenSeries} />}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
      />
      {/* Always mounted so screen readers hear each new count (decision K). */}
      <View aria-live="polite" style={styles.visuallyHidden}>
        <Text testID="grid-announcement">{announcement}</Text>
      </View>
    </>
  );

  if (inPanel) return <View style={[styles.screen, { backgroundColor: theme.background }]}>{grid}</View>;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {isWide ? (
        <AppTopNav active={activeNav} topInset={insets.top} />
      ) : (
        <View style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <GridHeader title={title} onBack={onBack} onSearch={onSearch} />
        </View>
      )}
      {grid}
    </View>
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  centered: {
    justifyContent: 'center',
  },
  phoneHeader: {
    // The 44 px buttons have their own padding, so the drawn icons line up with the 16 px gutter.
    paddingHorizontal: Spacing.one,
  },
  list: {
    flex: 1,
    alignSelf: 'stretch',
  },
  listContent: {
    alignSelf: 'center',
    paddingTop: Spacing.two,
  },
  listHeader: {
    gap: GENRE_LAYOUT.sectionGap,
    paddingBottom: GENRE_LAYOUT.sectionGap,
  },
  wideTitle: {
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.wideTitleFontSize,
    fontWeight: '800',
  },
  row: {
    gap: HOME_LAYOUT.cardGap,
  },
  rowGap: {
    height: GENRE_LAYOUT.rowGap,
  },
  loading: {
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  message: {
    gap: Spacing.two,
    paddingVertical: Spacing.four,
    alignItems: 'flex-start',
  },
  messageTitle: {
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.messageTitleFontSize,
    fontWeight: '700',
  },
  messageBody: {
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.bodyFontSize,
  },
  // Screen-reader-only text: 1 px, clipped, no layout impact.
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
  },
});
