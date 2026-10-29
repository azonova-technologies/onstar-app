import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BellIcon } from '@/components/icons/BellIcon';
import { NOTIFICATIONS_COPY, NOTIFICATIONS_LAYOUT } from '@/constants/notifications';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useTheme } from '@/hooks/use-theme';

type NotificationsEmptyProps = {
  onGoHome: () => void;
  /** Focus target when the screen opens with nothing in it. */
  headingRef: Ref<unknown>;
};

/** Nothing yet (5.3-N), laid out like My List's and History's empty states. */
export function NotificationsEmpty({ onGoHome, headingRef }: NotificationsEmptyProps) {
  const theme = useTheme();
  return (
    <View testID="notifications-empty" style={styles.empty}>
      <BellIcon color={theme.textSecondary} size={NOTIFICATIONS_LAYOUT.emptyIconSize} />
      <Text
        ref={headingRef as Ref<Text>}
        role="heading"
        aria-level={2}
        tabIndex={-1}
        style={[styles.title, { color: theme.text }]}>
        {NOTIFICATIONS_COPY.emptyTitle}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{NOTIFICATIONS_COPY.emptyBody}</Text>
      <View style={styles.button}>
        <OnboardingButton label={NOTIFICATIONS_COPY.goHome} variant="primary" onPress={onGoHome} />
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
    fontSize: NOTIFICATIONS_LAYOUT.emptyTitleFontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: NOTIFICATIONS_LAYOUT.emptyBodyFontSize,
    textAlign: 'center',
  },
  button: {
    marginTop: Spacing.two,
    alignSelf: 'stretch',
    maxWidth: NOTIFICATIONS_LAYOUT.emptyButtonMaxWidth,
    width: '100%',
    marginHorizontal: 'auto',
  },
});
