import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BookmarkIcon } from '@/components/icons/BookmarkIcon';
import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useTheme } from '@/hooks/use-theme';

type MyListEmptyProps = {
  onGoHome: () => void;
  /** Focus target when the last series is removed. */
  headingRef: Ref<unknown>;
};

/** Wireframe 5.1: "empty state links to Home" (5.1-I). */
export function MyListEmpty({ onGoHome, headingRef }: MyListEmptyProps) {
  const theme = useTheme();
  return (
    <View testID="my-list-empty" style={styles.empty}>
      <BookmarkIcon color={theme.textSecondary} size={MY_LIST_LAYOUT.emptyIconSize} />
      <Text
        ref={headingRef as Ref<Text>}
        role="heading"
        aria-level={2}
        tabIndex={-1}
        style={[styles.title, { color: theme.text }]}>
        {MY_LIST_COPY.emptyTitle}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{MY_LIST_COPY.emptyBody}</Text>
      <View style={styles.button}>
        <OnboardingButton label={MY_LIST_COPY.goHome} variant="primary" onPress={onGoHome} />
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
