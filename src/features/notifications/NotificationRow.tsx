import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NOTIFICATIONS_COPY, NOTIFICATIONS_LAYOUT } from '@/constants/notifications';
import { Fonts, Spacing } from '@/constants/theme';
import { rowName, timeLine } from '@/features/notifications/notifications';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { NotificationItem } from '@/types/notifications';
import type { PressableInteractionState } from '@/types/onboarding';

type NotificationRowProps = {
  item: NotificationItem;
  now: Date;
  /** Left / right padding inside the row (16 phone, 12 desktop). */
  padding: number;
  onOpen: (item: NotificationItem) => void;
  /** Focus target when coming back from a deep link. */
  rowRef: (rowId: string, node: unknown) => void;
};

/**
 * Wireframe 5.3 row: unread dot · **Lead** — body (wraps) / time. One accessible element (a link)
 * whose name carries the unread state, so the dot isn't the only cue (5.3-G). Hover tints on web.
 */
export const NotificationRow = memo(function NotificationRow({ item, now, padding, onOpen, rowRef }: NotificationRowProps) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  const { id } = item.notification;
  const time = timeLine(item, now);

  return (
    <Pressable
      ref={(node) => rowRef(id, node)}
      testID={`notification-row-${id}`}
      role="link"
      aria-label={rowName(item, now)}
      onPress={() => onOpen(item)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={(state: PressableInteractionState) => [
        styles.row,
        {
          paddingHorizontal: padding,
          borderBottomColor: theme.backgroundSelected,
          backgroundColor: hovered ? theme.backgroundElement : theme.background,
          opacity: pressableOpacity(state),
        },
      ]}>
      <View aria-hidden style={styles.dotColumn}>
        {item.unread ? (
          <View testID={`notification-dot-${id}`} style={[styles.dot, { backgroundColor: theme.text }]} />
        ) : null}
      </View>
      <View aria-hidden style={styles.text}>
        <Text style={[styles.body, { color: theme.text }]}>
          <Text style={styles.lead}>{item.lead}</Text>
          {NOTIFICATIONS_COPY.separator}
          {item.body}
        </Text>
        {time ? <Text style={[styles.time, { color: theme.textSecondary }]}>{time}</Text> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: NOTIFICATIONS_LAYOUT.minTouchTarget,
    flexDirection: 'row',
    paddingVertical: NOTIFICATIONS_LAYOUT.rowPaddingVertical,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dotColumn: {
    width: NOTIFICATIONS_LAYOUT.dotColumn,
    // Centre the dot on the first line of text.
    paddingTop: (NOTIFICATIONS_LAYOUT.bodyLineHeight - NOTIFICATIONS_LAYOUT.dotSize) / 2,
  },
  dot: {
    width: NOTIFICATIONS_LAYOUT.dotSize,
    height: NOTIFICATIONS_LAYOUT.dotSize,
    borderRadius: NOTIFICATIONS_LAYOUT.dotSize / 2,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: NOTIFICATIONS_LAYOUT.bodyFontSize,
    lineHeight: NOTIFICATIONS_LAYOUT.bodyLineHeight,
  },
  lead: {
    fontWeight: '700',
  },
  time: {
    fontFamily: Fonts.sans,
    fontSize: NOTIFICATIONS_LAYOUT.timeFontSize,
  },
});
