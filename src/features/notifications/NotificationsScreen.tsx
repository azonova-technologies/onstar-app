import type { Ref } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { PanelBackLink } from '@/components/PanelBackLink';
import { ProfileSubpagePanel } from '@/components/ProfileSubpagePanel';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { NOTIFICATIONS_COPY, NOTIFICATIONS_LAYOUT } from '@/constants/notifications';
import { Fonts, Spacing } from '@/constants/theme';
import { NotificationRow } from '@/features/notifications/NotificationRow';
import { NotificationsEmpty } from '@/features/notifications/NotificationsEmpty';
import { useNotifications } from '@/features/notifications/use-notifications';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

/**
 * Wireframe 5.3 Notifications (phone): ‹ · "Notifications" (centred) · Mark all read, then the rows.
 * Desktop (5.3-P, proposed): the shared top bar, `Home › Profile › Notifications`, a 32 px title
 * with Mark all read on the right, and a list up to 720 px.
 */
export function NotificationsScreen() {
  const state = useNotifications();
  // Desktop: in a panel the size of Profile's; × and Esc go Home through the page's own handler.
  return (
    <ProfileSubpagePanel title={NOTIFICATIONS_COPY.title} onClose={state.goHome}>
      <NotificationsPage state={state} />
    </ProfileSubpagePanel>
  );
}

/** Laid out inside the panel, so it sizes to it on desktop. */
function NotificationsPage({ state }: { state: ReturnType<typeof useNotifications> }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();
  const {
    rows,
    unread,
    isPending,
    isError,
    refetch,
    now,
    open,
    markAllRead,
    back,
    goHome,
    goProfile,
    toast,
    headingRef,
    emptyHeadingRef,
    registerRow,
  } = state;

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={NOTIFICATIONS_COPY.loading} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  // Phones: rows run the full width (wireframe separators). Desktop: ≤ 720 px, left-aligned in the column (as 5.2-K).
  const column = { width: contentWidth, paddingHorizontal: isWide ? gutter : 0 };
  const inner = isWide ? styles.wideInner : null;
  const rowPadding = isWide ? NOTIFICATIONS_LAYOUT.widePaddingHorizontal : gutter;
  const nothingUnread = unread === 0;

  const markAll = (
    <Pressable
      role="button"
      testID="notifications-mark-all"
      aria-label={NOTIFICATIONS_COPY.markAllReadLabel}
      aria-disabled={nothingUnread}
      disabled={nothingUnread}
      onPress={markAllRead}
      style={(pressState: PressableInteractionState) => [
        styles.headerAction,
        { opacity: pressableOpacity(pressState, nothingUnread) },
      ]}>
      <Text style={[styles.headerActionLabel, { color: nothingUnread ? theme.textSecondary : theme.text }]}>
        {NOTIFICATIONS_COPY.markAllRead}
      </Text>
    </Pressable>
  );

  const title = (
    <Text
      ref={headingRef as Ref<Text>}
      role="heading"
      aria-level={1}
      tabIndex={-1}
      numberOfLines={1}
      style={[
        styles.title,
        isWide ? styles.wideTitle : styles.phoneTitle,
        { color: theme.text },
      ]}>
      {NOTIFICATIONS_COPY.title}
    </Text>
  );

  const renderBody = () => {
    if (isPending) {
      return (
        <View style={styles.message}>
          <ActivityIndicator aria-label={NOTIFICATIONS_COPY.loading} color={theme.text} />
        </View>
      );
    }
    if (isError) {
      return (
        <View style={styles.message}>
          <Text role="alert" style={[styles.messageText, { color: theme.textSecondary }]}>
            {HOME_COPY.errorBody}
          </Text>
          <OnboardingButton label={HOME_COPY.retry} variant="secondary" onPress={() => refetch()} />
        </View>
      );
    }
    return (
      <FlatList
        testID="notifications-list"
        aria-label={NOTIFICATIONS_COPY.listLabel}
        style={styles.list}
        contentContainerStyle={[styles.listContent, column, { paddingBottom: insets.bottom + Spacing.four }]}
        data={rows}
        keyExtractor={(item) => item.notification.id}
        renderItem={({ item }) => (
          <View testID={`notification-cell-${item.notification.id}`} style={inner}>
            <NotificationRow item={item} now={now} padding={rowPadding} onOpen={open} rowRef={registerRow} />
          </View>
        )}
        ListEmptyComponent={<NotificationsEmpty onGoHome={goHome} headingRef={emptyHeadingRef} />}
      />
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {isWide ? (
        <>
          {/* Desktop: inside Profile's panel (the route adds it), under the top bar. */}
          <View style={column}>
            <View testID="notifications-header" style={[styles.wideHeader, inner]}>
              <PanelBackLink label={NOTIFICATIONS_COPY.profile} onPress={goProfile} />
              <View style={styles.wideTitleRow}>
                {title}
                {markAll}
              </View>
            </View>
          </View>
        </>
      ) : (
        <View testID="notifications-header" style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <View style={[styles.phoneHeaderRow, { paddingHorizontal: Spacing.two }]}>
            {/* The title sits in the middle of the row whatever the widths of Back and Mark all read. */}
            <View style={styles.phoneTitleBox} pointerEvents="box-none">
              {title}
            </View>
            <BackButton label={NOTIFICATIONS_COPY.back} onPress={back} />
            <View style={styles.phoneAction}>{markAll}</View>
          </View>
        </View>
      )}

      <View style={styles.body}>{renderBody()}</View>

      {/* "Subscription feature is coming soon" (VIP) and "All notifications marked as read"; always mounted. */}
      <ComingSoonToast toast={toast} bottomInset={insets.bottom} />
    </View>
  );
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
    alignSelf: 'center',
  },
  phoneHeaderRow: {
    minHeight: NOTIFICATIONS_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  phoneTitleBox: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    // Keeps the centred title clear of Back and Mark all read.
    paddingHorizontal: 112,
  },
  phoneAction: {
    marginRight: Spacing.one,
  },
  title: {
    fontFamily: Fonts.sans,
    fontWeight: '800',
  },
  phoneTitle: {
    fontSize: NOTIFICATIONS_LAYOUT.titleFontSize,
    textAlign: 'center',
  },
  wideTitle: {
    fontSize: NOTIFICATIONS_LAYOUT.wideTitleFontSize,
  },
  wideInner: {
    width: '100%',
    maxWidth: NOTIFICATIONS_LAYOUT.wideMaxWidth,
  },
  wideHeader: {
    gap: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  wideTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerAction: {
    minHeight: NOTIFICATIONS_LAYOUT.minTouchTarget,
    minWidth: NOTIFICATIONS_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionLabel: {
    fontFamily: Fonts.sans,
    fontSize: NOTIFICATIONS_LAYOUT.headerActionFontSize,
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
  },
  message: {
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  messageText: {
    fontFamily: Fonts.sans,
    fontSize: NOTIFICATIONS_LAYOUT.emptyBodyFontSize,
    textAlign: 'center',
  },
});
