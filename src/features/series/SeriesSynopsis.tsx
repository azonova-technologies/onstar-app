import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type SeriesSynopsisProps = {
  synopsis: string;
  /** Phone: 2 lines with **More** / **Less**; the desktop episode panel clamps to 3. */
  clamp: boolean;
  lines?: number;
};

export function SeriesSynopsis({ synopsis, clamp, lines = 2 }: SeriesSynopsisProps) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const textStyle = [styles.text, { color: theme.text }];

  if (!clamp) {
    return <Text style={textStyle}>{synopsis}</Text>;
  }

  return (
    <View style={styles.row}>
      <Text testID="synopsis" numberOfLines={expanded ? undefined : lines} style={[textStyle, styles.clamped]}>
        {synopsis}
      </Text>
      <Pressable
        role="button"
        aria-expanded={expanded}
        accessibilityState={{ expanded }}
        aria-label={SERIES_COPY.synopsisToggleLabel(expanded)}
        onPress={() => setExpanded(!expanded)}
        style={(state: PressableInteractionState) => [styles.toggle, { opacity: pressableOpacity(state) }]}>
        <Text style={[styles.text, styles.toggleLabel, { color: theme.text }]}>
          {expanded ? SERIES_COPY.less : SERIES_COPY.more}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  clamped: {
    flex: 1,
  },
  text: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    lineHeight: 22,
  },
  toggle: {
    minHeight: SERIES_LAYOUT.minTouchTarget,
    minWidth: SERIES_LAYOUT.minTouchTarget,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    // Sits on the last line of the text; the 44 px box grows upwards over the first line.
    marginBottom: -(SERIES_LAYOUT.minTouchTarget - 22) / 2,
    paddingBottom: (SERIES_LAYOUT.minTouchTarget - 22) / 2,
  },
  toggleLabel: {
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
});
