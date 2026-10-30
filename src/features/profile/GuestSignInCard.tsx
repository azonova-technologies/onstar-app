import { StyleSheet, Text, View } from 'react-native';

import { PersonIcon } from '@/components/icons/PersonIcon';
import { PROFILE_COPY, PROFILE_LAYOUT } from '@/constants/profile-screen';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useTheme } from '@/hooks/use-theme';

type GuestSignInCardProps = {
  onSignIn: () => void;
  /** Focus target on Back from Sign in (6.1-M). */
  buttonRef: (node: View | null) => void;
  /** Edit profile's own wording (6.3-G); Profile's by default. */
  title?: string;
  body?: string;
  testID?: string;
};

/** Wireframe 6.1 note: "Guest view: same screen with a Sign in card instead of the name" (6.1-B). */
export function GuestSignInCard({
  onSignIn,
  buttonRef,
  title = PROFILE_COPY.guestTitle,
  body = PROFILE_COPY.guestBody,
  testID = 'profile-guest-card',
}: GuestSignInCardProps) {
  const theme = useTheme();
  return (
    <View testID={testID} style={[styles.card, { borderColor: theme.backgroundSelected }]}>
      <View style={styles.top}>
        <View aria-hidden style={[styles.icon, { backgroundColor: theme.backgroundElement }]}>
          <PersonIcon color={theme.textSecondary} size={PROFILE_LAYOUT.iconSize} />
        </View>
        <View style={styles.text}>
          <Text role="heading" aria-level={2} style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
        </View>
      </View>
      <OnboardingButton label={PROFILE_COPY.signIn} variant="primary" onPress={onSignIn} buttonRef={buttonRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: PROFILE_LAYOUT.guestRadius,
    borderWidth: PROFILE_LAYOUT.borderWidth,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  icon: {
    width: PROFILE_LAYOUT.guestIconSize,
    height: PROFILE_LAYOUT.guestIconSize,
    borderRadius: PROFILE_LAYOUT.guestIconSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.guestTitleFontSize,
    fontWeight: '700',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.guestBodyFontSize,
    lineHeight: 20,
  },
});
