import { useRouter } from 'expo-router';
import type { Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BellIcon } from '@/components/icons/BellIcon';
import { NOTIFICATIONS_COLORS, NOTIFICATIONS_LAYOUT } from '@/constants/notifications';
import { ROUTES } from '@/constants/routes';
import { bellName } from '@/features/notifications/notifications';
import { useNotificationFeed } from '@/features/notifications/use-notifications';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

/**
 * The bell in the Profile header (wireframe 6.1, 5.3-K): opens Notifications. A dot shows while
 * anything is unread; the name carries the count ("Notifications, 2 unread"), so colour isn't the
 * only cue. Profile (6.1) places it in its header.
 */
type NotificationBellProps = {
  /** Profile's focus-return target (6.1-M). */
  buttonRef?: Ref<View>;
  /** Called just before Notifications opens, e.g. so Profile can remember what was used. */
  onOpen?: () => void;
};

export function NotificationBell({ buttonRef, onOpen }: NotificationBellProps = {}) {
  const theme = useTheme();
  const router = useRouter();
  const { unread } = useNotificationFeed();

  return (
    <Pressable
      ref={buttonRef}
      role="button"
      testID="notification-bell"
      aria-label={bellName(unread)}
      onPress={() => {
        onOpen?.();
        router.push(ROUTES.notifications);
      }}
      style={(state: PressableInteractionState) => [styles.target, { opacity: pressableOpacity(state) }]}>
      <BellIcon color={theme.text} size={NOTIFICATIONS_LAYOUT.bellIconSize} />
      {unread > 0 ? (
        <View
          aria-hidden
          testID="notification-bell-badge"
          style={[styles.badge, { backgroundColor: NOTIFICATIONS_COLORS.badge, borderColor: theme.background }]}
        />
      ) : null}
    </Pressable>
  );
}

const BADGE_OFFSET = (NOTIFICATIONS_LAYOUT.bellSize - NOTIFICATIONS_LAYOUT.bellIconSize) / 2;

const styles = StyleSheet.create({
  target: {
    width: NOTIFICATIONS_LAYOUT.bellSize,
    height: NOTIFICATIONS_LAYOUT.bellSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: BADGE_OFFSET,
    right: BADGE_OFFSET,
    width: NOTIFICATIONS_LAYOUT.badgeSize,
    height: NOTIFICATIONS_LAYOUT.badgeSize,
    borderRadius: NOTIFICATIONS_LAYOUT.badgeSize / 2,
    borderWidth: 2,
  },
});
