import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { GENRE_LAYOUT } from '@/constants/genre';
import { HISTORY_COPY } from '@/constants/history';
import { gridColumns, HOME_COPY, HOME_LAYOUT, posterCardWidth } from '@/constants/home';
import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { Fonts, Spacing } from '@/constants/theme';
import { tabFromParam } from '@/features/history/history';
import { HistoryList } from '@/features/history/HistoryList';
import { useHistory } from '@/features/history/use-history';
import { LikedGrid } from '@/features/my-list/LikedGrid';
import { MyListCard } from '@/features/my-list/MyListCard';
import { MyListEditBar } from '@/features/my-list/MyListEditBar';
import { MyListEmpty } from '@/features/my-list/MyListEmpty';
import { MyListSegments } from '@/features/my-list/MyListSegments';
import { MyListSkeleton } from '@/features/my-list/MyListSkeleton';
import { MyListUndoToast } from '@/features/my-list/MyListUndoToast';
import { useMyList } from '@/features/my-list/use-my-list';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { MyListTab } from '@/types/my-list';
import type { PressableInteractionState } from '@/types/onboarding';

/**
 * Wireframe 5.1 My List / 5.2 History (phone; three tabs: Saved, Liked, History) and the proposed desktop page (5.1-L, 5.2-K) under the
 * shared top bar. Header (My List · Edit on Saved, Clear on History) → Saved | History → the grid
 * (+ edit bar in Edit mode) or the History list. `/my-list?tab=history` opens History (5.2-J).
 */
export function MyListScreen() {
  const theme = useTheme();
  const { isWide, contentWidth } = useLayoutMetrics();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  // The URL decides until the viewer picks a segment; a new `?tab=` (a deep link) decides again.
  const [chosenTab, setChosenTab] = useState<MyListTab | null>(null);
  const [seenParam, setSeenParam] = useState(params.tab);
  if (params.tab !== seenParam) {
    setSeenParam(params.tab);
    setChosenTab(null);
  }
  const tab = chosenTab ?? tabFromParam(params.tab);
  const list = useMyList();
  const history = useHistory(tab === 'history');

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={MY_LIST_COPY.loading} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  const innerWidth = contentWidth - gutter * 2;
  // Same grid and card size as Home rails / Categories / See all.
  const columns = gridColumns(innerWidth, isWide);
  const cardGap = HOME_LAYOUT.cardGap;
  const cardWidth = posterCardWidth(innerWidth, columns);
  const onSaved = tab === 'saved';
  const showEdit = onSaved && !list.isPending && list.items.length > 0;
  const editBarShown = onSaved && list.editing;
  const showClear = tab === 'history' && !history.isPending && history.items.length > 0;
  // Leaving History closes its open row and Undo through `useHistory(active)` (5.2-I).
  const undo = onSaved
    ? list.undo && {
        id: list.undo.id,
        message: MY_LIST_COPY.removed(list.undo.count),
        label: MY_LIST_COPY.undoLabel(list.undo.count),
        run: list.undo.run,
        hold: list.undo.hold,
      }
    : tab === 'history'
      ? history.undo
      : null;

  const changeTab = (next: MyListTab) => {
    if (next !== 'saved') list.stopEditing();
    setChosenTab(next);
    // When the URL catches up, the param "changes" to this same segment, so nothing jumps.
    router.setParams({ tab: next });
  };

  const renderSaved = () => {
    if (list.isPending) {
      return <MyListSkeleton columns={columns} cardWidth={cardWidth} contentWidth={contentWidth} gutter={gutter} label={MY_LIST_COPY.loading} />;
    }
    if (list.isError) {
      return (
        <View style={styles.message}>
          <Text role="alert" style={[styles.bodyText, { color: theme.textSecondary }]}>
            {HOME_COPY.errorBody}
          </Text>
          <OnboardingButton label={HOME_COPY.retry} variant="secondary" onPress={() => list.refetch()} />
        </View>
      );
    }
    return (
      <FlatList
        // A new column count needs a fresh list (React Native can't change numColumns in place).
        key={`my-list-${columns}`}
        testID="my-list-grid"
        style={styles.list}
        contentContainerStyle={[styles.listContent, { width: contentWidth, paddingHorizontal: gutter }]}
        data={list.items}
        numColumns={columns}
        keyExtractor={(item) => item.series.id}
        columnWrapperStyle={{ gap: cardGap }}
        ItemSeparatorComponent={RowGap}
        renderItem={({ item }) => (
          <MyListCard
            item={item}
            width={cardWidth}
            editing={list.editing}
            selected={list.selection.includes(item.series.id)}
            onOpen={list.open}
            onToggle={list.toggleItem}
            cardRef={list.registerCard}
          />
        )}
        ListEmptyComponent={<MyListEmpty onGoHome={list.goHome} headingRef={list.emptyHeadingRef} />}
      />
    );
  };

  return (
    // On wide screens the top bar (tab layout) already sits under the status bar / notch.
    <SafeAreaView edges={isWide ? [] : ['top']} style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={[styles.top, { width: contentWidth, paddingHorizontal: gutter }]}>
        <View style={[styles.header, isWide && styles.headerWide]}>
          <Text
            role="heading"
            aria-level={1}
            style={[styles.title, { color: theme.text, fontSize: MY_LIST_LAYOUT.titleFontSize }]}>
            {MY_LIST_COPY.title}
          </Text>
          {showEdit ? (
            <Pressable
              role="button"
              testID="my-list-edit"
              aria-label={list.editing ? MY_LIST_COPY.doneLabel : MY_LIST_COPY.editLabel}
              onPress={list.editing ? list.stopEditing : list.startEditing}
              style={(state: PressableInteractionState) => [styles.headerAction, { opacity: pressableOpacity(state) }]}>
              <Text style={[styles.headerActionLabel, { color: theme.text }]}>
                {list.editing ? MY_LIST_COPY.done : MY_LIST_COPY.edit}
              </Text>
            </Pressable>
          ) : null}
          {showClear ? (
            <Pressable
              role="button"
              testID="history-clear"
              aria-label={HISTORY_COPY.clearLabel}
              onPress={history.clear}
              style={(state: PressableInteractionState) => [styles.headerAction, { opacity: pressableOpacity(state) }]}>
              <Text style={[styles.headerActionLabel, { color: theme.text }]}>{HISTORY_COPY.clear}</Text>
            </Pressable>
          ) : null}
          {/* Liked has no header action: an invisible twin of the Saved tab's Edit button keeps the row's geometry (and page alignment) identical across segments. */}
          {!showEdit && !showClear && isWide ? <View style={[styles.headerAction, styles.headerActionGhost]} aria-hidden /> : null}
        </View>
        <MyListSegments
          active={tab}
          onChange={changeTab}
          maxWidth={isWide ? MY_LIST_LAYOUT.wideSegmentMaxWidth : undefined}
        />
      </View>

      <View style={styles.body}>
        {onSaved ? (
          renderSaved()
        ) : tab === 'liked' ? (
          <LikedGrid columns={columns} cardWidth={cardWidth} cardGap={cardGap} contentWidth={contentWidth} gutter={gutter} />
        ) : (
          <HistoryList history={history} contentWidth={contentWidth} gutter={gutter} wide={isWide} posterWidth={cardWidth} />
        )}
      </View>

      {editBarShown ? (
        <View style={{ width: contentWidth }}>
          <MyListEditBar
            count={list.selection.length}
            allSelected={list.allSelected}
            onToggleAll={list.toggleAll}
            onRemove={list.removeSelected}
            gutter={gutter}
            wide={isWide}
          />
        </View>
      ) : null}

      {undo ? (
        <MyListUndoToast
          key={`${tab}-${undo.id}`}
          message={undo.message}
          undoLabel={undo.label}
          onUndo={undo.run}
          onHold={undo.hold}
          bottom={(editBarShown ? MY_LIST_LAYOUT.buttonHeight + MY_LIST_LAYOUT.editBarPadding * 2 : 0) + MY_LIST_LAYOUT.toastGap}
        />
      ) : null}
      {/* Screen-reader announcements ("2 series removed", "Removed from history"); always mounted. */}
      <ComingSoonToast toast={tab === 'history' ? history.toast : list.toast} />
    </SafeAreaView>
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
  top: {
    gap: MY_LIST_LAYOUT.sectionGap,
    paddingBottom: MY_LIST_LAYOUT.sectionGap,
  },
  header: {
    minHeight: MY_LIST_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerWide: {
    paddingTop: Spacing.four,
  },
  title: {
    fontFamily: Fonts.sans,
    fontWeight: '800',
  },
  headerActionGhost: {
    opacity: 0,
  },
  headerAction: {
    minHeight: MY_LIST_LAYOUT.minTouchTarget,
    minWidth: MY_LIST_LAYOUT.minTouchTarget,
    // The label lines up with the gutter; the target reaches past it.
    marginRight: -Spacing.two,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionLabel: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.headerActionFontSize,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  list: {
    flex: 1,
    alignSelf: 'stretch',
  },
  listContent: {
    alignSelf: 'center',
    paddingBottom: Spacing.five,
  },
  rowGap: {
    height: GENRE_LAYOUT.rowGap,
  },
  message: {
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.emptyTitleFontSize,
    fontWeight: '800',
  },
  bodyText: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
});
