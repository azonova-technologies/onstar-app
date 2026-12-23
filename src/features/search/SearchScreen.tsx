import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, type RefObject } from 'react';
import {
    AccessibilityInfo,
    ActivityIndicator,
    FlatList,
    Keyboard,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    View,
    type TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { OverlayPanel } from '@/components/OverlayPanel';
import { genreHref, playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { SEARCH_COPY, SEARCH_LAYOUT, SEARCH_PARAMS, SEARCH_TIMING } from '@/constants/search';
import { Fonts, Spacing } from '@/constants/theme';
import { HomeScreen } from '@/features/home/HomeScreen';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { BrowseGenresGrid } from '@/features/search/BrowseGenresGrid';
import { RecentSearches } from '@/features/search/RecentSearches';
import {
    filterLanguage,
    isSearchableQuery,
    parseSearchFilter,
    searchFilterChips,
} from '@/features/search/search-catalogue';
import { SearchEmptyState } from '@/features/search/SearchEmptyState';
import { SearchField } from '@/features/search/SearchField';
import { SearchFilterChips } from '@/features/search/SearchFilterChips';
import { SearchResultRow } from '@/features/search/SearchResultRow';
import { TrendingSearches } from '@/features/search/TrendingSearches';
import { useDebouncedState } from '@/features/search/use-debounced-value';
import { useRecentSearches } from '@/features/search/use-recent-searches';
import { useSearchResults, useTrendingSearches } from '@/features/search/use-search';
import { useSearchScreenKeys, type SearchKeyAction } from '@/features/search/use-search-shortcuts';
import { useCloseOverlay } from '@/hooks/use-close-overlay';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReturnFocus } from '@/hooks/use-return-focus';
import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { useTheme } from '@/hooks/use-theme';
import type { SearchFilter, SearchResult } from '@/types/search';
import type { GenreId, LanguageId } from '@/types/taste-picker';

type SearchParams = { q?: string; filter?: string };

const NO_TRENDING: readonly string[] = [];
const NON_LANGUAGE_FILTERS: readonly SearchFilter[] = ['all', 'completed', 'new'];

const paramText = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '');

/**
 * Wireframes 2.3 Search (idle) and 2.4 Search results (while there is text), on one route.
 * The query and filter live in the URL (`/search?q=revenge&filter=new`) so Back and refresh keep them.
 */
export function SearchScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isWide } = useLayoutMetrics();
  const inputRef = useRef<TextInput>(null);
  const close = useCloseOverlay();
  // Esc / × closes Search back to the page: focus returns to the control that opened it (web).
  useReturnFocus(true);
  if (!isWide) return <SearchPage inputRef={inputRef} />;
  // Desktop: Home stays behind as the live backdrop; Search is a dropdown panel over it (3.2-G).
  return (
    <View style={[styles.frame, { backgroundColor: theme.background }]}>
      <HomeScreen backdrop />
      {/* Centred under the top bar, floating over the running hero (stage off: the hero IS the
          backdrop). No top-bar anchor: the nav's search field sits far right on wide windows. */}
      <OverlayPanel title={SEARCH_COPY.heading} onClose={close} size="search" closeOnEscape={false} stage={false}>
        <SearchPage inputRef={inputRef} />
      </OverlayPanel>
      {/* After the panel so the nav pill stays on top and clickable. */}
      <AppTopNav active={null} topInset={insets.top} overlay onSearch={() => inputRef.current?.focus()} />
    </View>
  );
}

function SearchPage({ inputRef }: { inputRef: RefObject<TextInput | null> }) {
  const theme = useTheme();
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();
  const params = useLocalSearchParams<SearchParams>();

  const urlQuery = paramText(params.q);
  const text = useDebouncedState(urlQuery, SEARCH_TIMING.debounceMs);
  const filter = parseSearchFilter(paramText(params.filter) || undefined);
  const recent = useRecentSearches();
  const trending = useTrendingSearches();
  const saved = useProfilePreferences();

  // A language already in the URL keeps its chip, even if the saved languages say otherwise.
  const chipLanguage = NON_LANGUAGE_FILTERS.includes(filter)
    ? filterLanguage(saved.data?.languages)
    : (filter as LanguageId);
  const chips = searchFilterChips(chipLanguage);

  const hasText = text.value.trim().length > 0;
  const activeQuery = hasText ? text.debounced : '';
  const results = useSearchResults(activeQuery, filter);
  // Punctuation only ("!!!") has nothing to match, so the search never runs: that is "no results", not a spinner.
  const matchless = activeQuery.trim().length > 0 && !isSearchableQuery(activeQuery);
  const items: readonly SearchResult[] = matchless ? [] : (results.data?.pages.flatMap((page) => page.items) ?? []);
  const total = matchless ? 0 : (results.data?.pages[0]?.total ?? 0);
  const activeQueryRef = useRef(activeQuery);
  useEffect(() => {
    activeQueryRef.current = activeQuery;
  }, [activeQuery]);

  // Mirror the debounced query into the URL without adding history entries (decision C).
  const debouncedQuery = text.debounced.trim();
  useEffect(() => {
    if (debouncedQuery === urlQuery) return;
    router.setParams({ [SEARCH_PARAMS.query]: debouncedQuery || undefined });
  }, [debouncedQuery, urlQuery, router]);

  const settled = matchless || (isSearchableQuery(activeQuery) && results.isSuccess && !results.isPlaceholderData);
  const announcement = settled
    ? total > 0
      ? SEARCH_COPY.resultCount(total)
      : SEARCH_COPY.noResults(activeQuery.trim())
    : '';
  useEffect(() => {
    if (announcement && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  const focusField = () => inputRef.current?.focus();
  const leave = () => (router.canGoBack() ? router.back() : router.replace(ROUTES.home));

  /** Recent chip or trending row: search straight away, remember it, show the results. */
  const runSearch = (query: string) => {
    text.setNow(query);
    recent.add(query);
    Keyboard.dismiss();
  };
  const submit = () => {
    if (!isSearchableQuery(text.value)) return;
    text.setNow(text.value);
    recent.add(text.value);
  };
  const clearQuery = () => {
    text.setNow('');
    focusField();
  };
  /**
   * Opening a result counts as using that search (decision D).
   * WHY: read through a ref — FlatList skips re-rendering rows whose item didn't change, so a
   * row's press handler can belong to an earlier query (seen in the browser: it saved the old one).
   */
  const rememberActiveQuery = () => {
    const query = activeQueryRef.current;
    if (isSearchableQuery(query)) recent.add(query);
  };
  const openSeries = (seriesId: string) => {
    rememberActiveQuery();
    router.push(seriesHref(seriesId));
  };
  const playSeries = (seriesId: string) => {
    rememberActiveQuery();
    router.push(playerHref(seriesId, 1));
  };
  const openGenre = (id: GenreId) => router.push(genreHref(id));
  const selectFilter = (next: SearchFilter) =>
    router.setParams({ [SEARCH_PARAMS.filter]: next === 'all' ? undefined : next });

  useSearchScreenKeys(Platform.OS === 'web' && isFocused, text.value.length > 0, (action: SearchKeyAction) => {
    if (action === 'focus') focusField();
    else if (action === 'clear') clearQuery();
    else leave();
  });

  // Width is unknown until the web page hydrates: show only the loading shell (2.1 rule).
  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={SEARCH_COPY.searching} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? SEARCH_LAYOUT.wideGutter : SEARCH_LAYOUT.mobileGutter;
  const columnWidth = isWide ? Math.min(contentWidth, SEARCH_LAYOUT.wideMaxWidth) : contentWidth;
  const innerWidth = columnWidth - gutter * 2;
  const genreColumns = isWide ? SEARCH_LAYOUT.genreColumnsWide : SEARCH_LAYOUT.genreColumnsMobile;
  const column = { width: columnWidth, paddingHorizontal: gutter };
  const bottomPadding = { paddingBottom: insets.bottom + SEARCH_LAYOUT.sectionGap };
  const idleContent = [styles.listContent, styles.sections, column, bottomPadding];
  // Result rows sit flush, split by hairlines (wireframe 2.4), so no section gap there.
  const resultsContent = [styles.listContent, column, bottomPadding];
  const scrollProps = { keyboardShouldPersistTaps: 'handled', keyboardDismissMode: 'on-drag' } as const;

  const trendingSection = <TrendingSearches queries={trending.data ?? NO_TRENDING} onSearch={runSearch} />;
  const genresSection = <BrowseGenresGrid width={innerWidth} columns={genreColumns} onOpenGenre={openGenre} />;

  const renderIdle = () => (
    <ScrollView testID="search-idle" style={styles.scroll} contentContainerStyle={idleContent} {...scrollProps}>
      <RecentSearches items={recent.items} onSearch={runSearch} onRemove={recent.remove} onClear={recent.clear} />
      {trendingSection}
      {genresSection}
    </ScrollView>
  );

  const renderListEmpty = () => {
    if (results.isError && !matchless) {
      return (
        <View style={styles.message}>
          <Text role="heading" aria-level={2} style={[styles.messageTitle, { color: theme.text }]}>
            {SEARCH_COPY.errorTitle}
          </Text>
          <Text role="alert" style={[styles.messageBody, { color: theme.textSecondary }]}>
            {SEARCH_COPY.errorBody}
          </Text>
          <OnboardingButton label={SEARCH_COPY.retry} variant="secondary" onPress={() => results.refetch()} />
        </View>
      );
    }
    if (settled) {
      return (
        <SearchEmptyState query={activeQuery}>
          {trendingSection}
          {genresSection}
        </SearchEmptyState>
      );
    }
    return (
      <View style={styles.loading}>
        <ActivityIndicator aria-label={SEARCH_COPY.searching} color={theme.text} />
      </View>
    );
  };

  const renderListFooter = () => {
    if (results.isFetchNextPageError) {
      return (
        <View style={styles.message}>
          <Text role="alert" style={[styles.messageBody, { color: theme.textSecondary }]}>
            {SEARCH_COPY.errorTitle}
          </Text>
          <OnboardingButton label={SEARCH_COPY.retry} variant="secondary" onPress={() => results.fetchNextPage()} />
        </View>
      );
    }
    if (results.isFetchingNextPage) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator aria-label={SEARCH_COPY.loadingMore} color={theme.text} />
        </View>
      );
    }
    return null;
  };

  const loadMore = () => {
    if (results.hasNextPage && !results.isFetching && !results.isFetchNextPageError) results.fetchNextPage();
  };

  const renderResults = () => (
    <FlatList
      testID="search-results"
      style={styles.scroll}
      contentContainerStyle={resultsContent}
      data={items}
      keyExtractor={(item) => item.series.id}
      renderItem={({ item }) => <SearchResultRow series={item.series} onOpen={openSeries} onPlay={playSeries} />}
      ListHeaderComponent={
        <View style={styles.resultsHeader}>
          <SearchFilterChips chips={chips} selected={filter} onSelect={selectFilter} />
          {items.length > 0 ? (
            <Text aria-hidden style={[styles.count, { color: theme.textSecondary }]}>
              {SEARCH_COPY.resultCount(total)}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={renderListEmpty}
      ListFooterComponent={renderListFooter}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      {...scrollProps}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Text role="heading" aria-level={1} style={styles.visuallyHidden}>
        {SEARCH_COPY.heading}
      </Text>
      <View
        style={[
          styles.header,
          column,
          { paddingTop: isWide ? SEARCH_LAYOUT.sectionGap : insets.top + Spacing.two },
        ]}>
        <SearchField
          inputRef={inputRef}
          value={text.value}
          onChangeText={text.setValue}
          onSubmit={submit}
          onClear={clearQuery}
          onCancel={isWide ? undefined : leave}
          onBack={clearQuery}
        />
      </View>
      {hasText ? renderResults() : renderIdle()}
      {/* Always mounted so screen readers hear each new count (decision H). */}
      <View aria-live="polite" style={styles.visuallyHidden}>
        <Text testID="search-announcement">{announcement}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  body: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  centered: {
    justifyContent: 'center',
  },
  header: {
    paddingBottom: Spacing.two,
  },
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  listContent: {
    alignSelf: 'center',
    paddingTop: Spacing.two,
  },
  sections: {
    gap: SEARCH_LAYOUT.sectionGap,
  },
  resultsHeader: {
    gap: Spacing.two,
    paddingBottom: Spacing.one,
  },
  count: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.smallFontSize,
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
    fontSize: SEARCH_LAYOUT.sectionTitleFontSize,
    fontWeight: '700',
  },
  messageBody: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.bodyFontSize,
  },
  // Screen-reader-only text: 1 px, clipped, no layout impact.
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
  },
});
