import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { SeriesPoster } from '@/components/SeriesPoster';
import { PosterHover } from '@/components/ui/PosterHover';
import { HOME_LAYOUT } from '@/constants/home';
import { MY_LIST_LAYOUT } from '@/constants/my-list';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { cardName, statusLine } from '@/features/my-list/my-list';
import { cardTransform, HOVER_TRANSITION, useMouseHover } from '@/hooks/use-mouse-hover';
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
  // Same 9:16 poster, corners and hover as Categories' cards (SeriesCard).
  const posterHeight = width / HOME_LAYOUT.posterAspectRatio;
  const { hovered, moving, canMove, hoverProps } = useMouseHover();
  const name = cardName(item, editing);
  // Not started / New EPs / Finished ride on the poster as a chip; in-progress shows "EP n / N" under the title.
  const chip = item.status.kind === 'inProgress' ? null : { label: statusLine(item.status), tone: item.status.kind === 'newEpisodes' ? ('accent' as const) : ('quiet' as const) };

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
      {...hoverProps}
      style={(state: PressableInteractionState) => [styles.card, HOVER_TRANSITION, cardTransform(state.pressed, canMove, moving), { width, opacity: pressableOpacity(state) }]}>
      <View style={styles.posterBox}>
        <SeriesPoster posterUrl={series.posterUrl} width={width} height={posterHeight} />
        {chip ? (
          <View aria-hidden testID="my-list-status-chip" style={[styles.chip, chip.tone === 'accent' ? styles.chipAccent : styles.chipQuiet]}>
            <Text style={[styles.chipText, { color: chip.tone === 'accent' ? theme.onAccent : theme.text }]}>{chip.label}</Text>
          </View>
        ) : null}
        {editing ? (
          <View
            aria-hidden
            testID={selected ? 'my-list-check-on' : 'my-list-check-off'}
            style={[
              styles.check,
              selected
                ? { backgroundColor: theme.accent, borderColor: theme.accent }
                : { backgroundColor: theme.scrim, borderColor: theme.onVideo },
            ]}>
            {selected ? <View style={[styles.tick, { borderColor: theme.onAccent }]} /> : null}
          </View>
        ) : null}
        <PosterHover hovered={hovered && !editing} radius={HOME_LAYOUT.posterRadius} />
        <View aria-hidden style={styles.progressTrack}>
          <View testID="my-list-card-progress" style={[styles.progressFill, { width: `${Math.round(item.progress * 100)}%` }]} />
        </View>
      </View>
      <Text aria-hidden numberOfLines={1} style={[styles.title, { color: theme.text }]}>
        {series.title}
      </Text>
      {chip ? null : (
        <Text aria-hidden numberOfLines={1} style={[styles.status, { color: theme.textSecondary }]}>
          {statusLine(item.status)}
        </Text>
      )}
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
  posterBox: { borderRadius: HOME_LAYOUT.posterRadius, overflow: 'hidden' },
  chip: { position: 'absolute', top: Spacing.two, left: Spacing.two, paddingHorizontal: Spacing.two, paddingVertical: 3, borderRadius: Radius.sm },
  chipAccent: { backgroundColor: Colors.dark.accent },
  chipQuiet: { backgroundColor: Colors.dark.videoControlBg },
  chipText: { fontFamily: Fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  // The bar sits on the poster's bottom edge; its track stays visible on bright artwork.
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: HOME_LAYOUT.progressHeight + 1, backgroundColor: Colors.dark.videoTrack },
  progressFill: { height: '100%', backgroundColor: Colors.dark.accentText },
  title: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.cardTitleFontSize,
    fontWeight: '700',
    marginTop: Spacing.one,
  },
  status: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize,
  },
});
