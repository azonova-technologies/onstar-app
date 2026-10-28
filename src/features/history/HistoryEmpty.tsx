import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ClockIcon } from '@/components/icons/ClockIcon';
import { HISTORY_COPY, HISTORY_LAYOUT } from '@/constants/history';
import { MY_LIST_LAYOUT } from '@/constants/my-list';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useTheme } from '@/hooks/use-theme';

type HistoryEmptyProps = {
  onGoHome: () => void;
  /** Focus target after Clear or removing the last row. */
  headingRef: Ref<unknown>;
};

/** Nothing watched (or all removed): 5.2-H, laid out like 5.1's empty state. */
export function HistoryEmpty({ onGoHome, headingRef }: HistoryEmptyProps) {
  const theme = useTheme();
  return (
    <View testID="history-empty" style={styles.empty}>
      <ClockIcon color={theme.textSecondary} size={HISTORY_LAYOUT.emptyIconSize} />
      <Text
        ref={headingRef as Ref<Text>}
        role="heading"
        aria-level={2}
        tabIndex={-1}
        style={[styles.title, { color: theme.text }]}>
        {HISTORY_COPY.emptyTitle}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{HISTORY_COPY.emptyBody}</Text>
      <View style={styles.button}>
        <OnboardingButton label={HISTORY_COPY.goHome} variant="primary" onPress={onGoHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.six,
    paddingHorizontal: Spacing.three,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.emptyTitleFontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
  button: {
    marginTop: Spacing.two,
    alignSelf: 'stretch',
    maxWidth: 320,
    width: '100%',
    marginHorizontal: 'auto',
  },
});
