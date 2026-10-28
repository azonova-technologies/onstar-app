import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { SeriesPoster } from '@/components/SeriesPoster';
import { HOME_LAYOUT } from '@/constants/home';
import { MY_LIST_LAYOUT } from '@/constants/my-list';
import { Fonts, Spacing } from '@/constants/theme';
import { cardName, statusLine } from '@/features/my-list/my-list';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { MyListItem } from '@/types/my-list';
import type { PressableInteractionState } from '@/types/onboarding';
import type { WebKeyboardProps } from '@/types/taste-picker';

type MyListCardProps = {
  item: MyListItem;
  width: number;
  editing: boolean;
  selected: boolean;
  onOpen: (item: MyListItem) => void;
  onToggle: (seriesId: string) => void;
  /** Focus target after Remove / Undo. */
  cardRef: (seriesId: string, node: unknown) => void;
};

/**
 * Wireframe 5.1 grid card: 9:16 poster, a 3 px bar, title, status line. One element with one name.
 * Edit mode turns it into a checkbox with a check on the poster (5.1-H).
 */
export function MyListCard({ item, width, editing, selected, onOpen, onToggle, cardRef }: MyListCardProps) {
  const theme = useTheme();
  const { series } = item;
  const posterHeight = width / HOME_LAYOUT.posterAspectRatio;
  const name = cardName(item, editing);

  // react-native-web presses on Space only for role="button" (as PillButton): a checkbox wires Space itself.
  const webKeyboardProps: WebKeyboardProps =
    Platform.OS === 'web' && editing
      ? {
          onKeyDown: (event) => {
            if (event.key !== ' ') return;
            event.preventDefault();
            onToggle(series.id);
          },
        }
      : {};

  return (
    <Pressable
      ref={(node) => cardRef(series.id, node)}
      testID={`my-list-card-${series.id}`}
      role={editing ? 'checkbox' : 'link'}
      aria-label={name}
      aria-checked={editing ? selected : undefined}
      {...webKeyboardProps}
      onPress={() => (editing ? onToggle(series.id) : onOpen(item))}
      style={(state: PressableInteractionState) => [styles.card, { width, opacity: pressableOpacity(state) }]}>
      <View>
        <SeriesPoster posterUrl={series.posterUrl} width={width} height={posterHeight} />
        {editing ? (
          <View
            aria-hidden
            testID={selected ? 'my-list-check-on' : 'my-list-check-off'}
            style={[
              styles.check,
              selected
                ? { backgroundColor: theme.text, borderColor: theme.text }
                : { backgroundColor: theme.background, borderColor: theme.text },
            ]}>
            {selected ? <View style={[styles.tick, { borderColor: theme.background }]} /> : null}
          </View>
        ) : null}
      </View>
      <View aria-hidden style={[styles.progressTrack, { backgroundColor: theme.backgroundSelected }]}>
        <View
          testID="my-list-card-progress"
          style={[styles.progressFill, { width: `${Math.round(item.progress * 100)}%`, backgroundColor: theme.text }]}
        />
      </View>
      <Text aria-hidden numberOfLines={1} style={[styles.title, { color: theme.text }]}>
        {series.title}
      </Text>
      <Text aria-hidden numberOfLines={1} style={[styles.status, { color: theme.textSecondary }]}>
        {statusLine(item.status)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.one,
  },
  check: {
    position: 'absolute',
    top: MY_LIST_LAYOUT.checkInset,
    right: MY_LIST_LAYOUT.checkInset,
    width: MY_LIST_LAYOUT.checkSize,
    height: MY_LIST_LAYOUT.checkSize,
    borderRadius: MY_LIST_LAYOUT.checkSize / 2,
    borderWidth: MY_LIST_LAYOUT.checkBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A rotated "L": the check mark.
  tick: {
    width: MY_LIST_LAYOUT.checkSize * 0.28,
    height: MY_LIST_LAYOUT.checkSize * 0.5,
    marginTop: -MY_LIST_LAYOUT.checkSize * 0.08,
    borderRightWidth: MY_LIST_LAYOUT.checkBorderWidth,
    borderBottomWidth: MY_LIST_LAYOUT.checkBorderWidth,
    transform: [{ rotate: '45deg' }],
  },
  progressTrack: {
    height: HOME_LAYOUT.progressHeight,
    borderRadius: HOME_LAYOUT.progressHeight,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.cardTitleFontSize,
    fontWeight: '700',
  },
  status: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize,
  },
});
