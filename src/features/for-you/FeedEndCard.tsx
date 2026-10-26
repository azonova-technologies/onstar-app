import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Fonts, Spacing } from '@/constants/theme';
import { StageButton } from '@/features/for-you/StageButton';
import type { FeedFooterState } from '@/types/for-you';

type FeedEndCardProps = {
  state: FeedFooterState;
  width: number;
  height: number;
  onRetry: () => void;
  onStartOver: () => void;
  onHome: () => void;
};

/** The page after the last card: loading more, a retry, or the end of the feed. */
export function FeedEndCard({ state, width, height, onRetry, onStartOver, onHome }: FeedEndCardProps) {
  return (
    <View style={[styles.card, { width, height }]} testID={`feed-footer-${state}`}>
      {state === 'loading-more' ? (
        <ActivityIndicator aria-label={FOR_YOU_COPY.loadingMore} color={FOR_YOU_COLORS.text} />
      ) : null}

      {state === 'load-more-failed' ? (
        <>
          <Text role="alert" style={styles.body}>
            {FOR_YOU_COPY.loadMoreFailed}
          </Text>
          <StageButton label={FOR_YOU_COPY.retry} variant="solid" onPress={onRetry} />
        </>
      ) : null}

      {state === 'end' ? (
        <>
          <Text role="heading" aria-level={2} style={styles.title}>
            {FOR_YOU_COPY.endTitle}
          </Text>
          <Text style={styles.body}>{FOR_YOU_COPY.endBody}</Text>
          <View style={styles.actions}>
            <StageButton label={FOR_YOU_COPY.startOver} variant="solid" onPress={onStartOver} />
            <StageButton label={FOR_YOU_COPY.backToHome} variant="outline" onPress={onHome} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    backgroundColor: FOR_YOU_COLORS.stage,
  },
  title: {
    color: FOR_YOU_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.seriesTitleFontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    color: FOR_YOU_COLORS.textSecondary,
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hookFontSize,
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    maxWidth: 320,
    width: '100%',
    marginHorizontal: 'auto',
    gap: Spacing.two,
  },
});
