import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY, SIGN_IN_LAYOUT } from '@/constants/sign-in';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { LegalFooter } from '@/features/sign-in/LegalFooter';
import { signInReturnRoute, useSignInActions } from '@/features/sign-in/use-sign-in-actions';
import { useTheme } from '@/hooks/use-theme';
import type { SignInOrigin } from '@/types/auth';

type SignInScreenProps = {
  /**
   * `launch` (1.3): Google or guest (Skip), both continue to the Taste picker.
   * `profile` (6.1-J): opened by a guest from Profile, so Skip is hidden (they already are a guest)
   * and success or Back returns to Profile. `settings` (6.2-J): the same, back to Settings.
   */
  origin?: SignInOrigin;
};

/** Wireframe 1.3 — Google or guest (Skip); both continue to the Taste picker (1.5). */
export function SignInScreen({ origin = 'launch' }: SignInScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const actions = useSignInActions(origin);
  // Opened by a guest from Profile or Settings: no Skip, and Back returns there.
  const fromAccount = origin !== 'launch';
  const { errorMessage } = actions;

  // iOS has no live regions, so VoiceOver needs an explicit announcement.
  useEffect(() => {
    if (errorMessage && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(errorMessage);
  }, [errorMessage]);

  // Deep-linked straight to /sign-in (e.g. web refresh) has no history; fall back to the slides (or Profile / Settings).
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace(fromAccount ? signInReturnRoute(origin) : ROUTES.onboarding);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.column}>
        <View style={styles.header}>
          <BackButton label={SIGN_IN_COPY.back} onPress={goBack} />
          {/* A guest already has an account; Skip would make a second one. */}
          {fromAccount ? null : (
            <OnboardingButton
              label={actions.isGuestPending ? SIGN_IN_COPY.continuingAsGuest : SIGN_IN_COPY.skip}
              variant="text"
              onPress={actions.skip}
              disabled={actions.isBusy}
              busy={actions.isGuestPending}
            />
          )}
        </View>

        <View style={styles.body}>
          <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
            {SIGN_IN_COPY.title}
          </Text>

          <OnboardingButton
            label={actions.isGooglePending ? SIGN_IN_COPY.openingGoogle : SIGN_IN_COPY.continueWithGoogle}
            variant="secondary"
            onPress={actions.signInWithGoogle}
            disabled={actions.isBusy}
            busy={actions.isGooglePending}
          />

          {/* Always mounted so web/Android register the live region before a message appears. */}
          <View aria-live="polite">
            {errorMessage ? <Text style={[styles.error, { color: theme.text }]}>{errorMessage}</Text> : null}
          </View>
        </View>

        <View style={styles.footer}>
          <LegalFooter />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: SIGN_IN_LAYOUT.maxContentWidth,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.four,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SIGN_IN_LAYOUT.titleFontSize,
    fontWeight: '800',
  },
  error: {
    fontFamily: Fonts.sans,
    fontSize: SIGN_IN_LAYOUT.errorFontSize,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});
