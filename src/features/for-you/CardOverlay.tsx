import { StyleSheet, Text, View } from 'react-native';

import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Fonts, Spacing } from '@/constants/theme';
import { forYouMeta } from '@/features/for-you/for-you-feed';
import { StageButton } from '@/features/for-you/StageButton';
import type { ForYouItem } from '@/types/for-you';

type CardOverlayProps = {
  item: ForYouItem;
  isWide: boolean;
  onWatch: () => void;
};

/** Bottom-left of the card: title, "EP 1 · Romance · 60 episodes", two-line hook, Watch full series. */
export function CardOverlay({ item, isWide, onWatch }: CardOverlayProps) {
  return (
    <View style={styles.overlay}>
      <Text
        role="heading"
        aria-level={2}
        numberOfLines={2}
        style={[styles.title, styles.shadow, isWide ? styles.titleWide : null]}>
        {item.series.title}
      </Text>
      <Text style={[styles.meta, styles.shadow]}>{forYouMeta(item)}</Text>
      <Text numberOfLines={2} style={[styles.hook, styles.shadow]}>
        {item.series.hook}
      </Text>
      <View style={styles.watch}>
        <StageButton
          label={FOR_YOU_COPY.watchFullSeries}
          accessibilityLabel={FOR_YOU_COPY.watchFullSeriesLabel(item.series.title)}
          variant="solid"
          onPress={onWatch}
          testID="watch-full-series"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    gap: Spacing.one + 2,
    alignItems: 'flex-start',
  },
  shadow: {
    textShadowColor: FOR_YOU_COLORS.textShadow,
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
  title: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.seriesTitleFontSize,
    fontWeight: '800',
  },
  titleWide: {
    fontSize: FOR_YOU_LAYOUT.wideSeriesTitleFontSize,
  },
  meta: {
    color: FOR_YOU_COLORS.textSecondary,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.metaFontSize,
    fontWeight: '600',
  },
  hook: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hookFontSize,
    lineHeight: FOR_YOU_LAYOUT.hookFontSize * 1.35,
  },
  watch: {
    marginTop: Spacing.two,
  },
});
