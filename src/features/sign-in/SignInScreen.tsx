import { useRouter } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { GoogleMark } from '@/components/ui/GoogleMark';
import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY, SIGN_IN_LAYOUT } from '@/constants/sign-in';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { AppleSignInButton } from '@/features/sign-in/AppleSignInButton';
import { LegalFooter } from '@/features/sign-in/LegalFooter';
import { peekSignInNotice, takeSignInNotice } from '@/features/sign-in/sign-in-notice';
import { useAppleSignInAvailable } from '@/features/sign-in/use-apple-sign-in-available';
import { signInReturnRoute, useSignInActions } from '@/features/sign-in/use-sign-in-actions';
import { useTheme } from '@/hooks/use-theme';
import { useToast } from '@/hooks/use-toast';
import type { SignInOrigin } from '@/types/auth';

type SignInScreenProps = {
  /**
   * `launch` (1.3): Google or guest (Skip), both continue to the Taste picker.
   * `profile` (6.1-J): opened by a guest from Profile, so Skip is hidden (they already are a guest)
   * and success or Back returns to Profile. `settings` (6.2-J): the same, back to Settings.
   */
  origin?: SignInOrigin;
};

/** Wireframe 1.3 — Google (and Apple on iOS) or guest (Skip); both continue to the Taste picker (1.5). */
export function SignInScreen({ origin = 'launch' }: SignInScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const actions = useSignInActions(origin);
  const appleAvailable = useAppleSignInAvailable();
  // Opened by a guest from Profile or Settings: no Skip, and Back returns there.
  const fromAccount = origin !== 'launch';
  const { errorMessage } = actions;
  // A one-time message from the screen before, e.g. "Your account has been deleted." (6.5-L). Shown
  // until Google or Skip is pressed, and announced once through the toast's live region (which also
  // tells VoiceOver), as Profile does with its messages.
  const toast = useToast();
  const announce = toast.announce;
  const [notice, setNotice] = useState<string | null>(peekSignInNotice);

  useEffect(() => {
    const message = takeSignInNotice();
    if (message) announce(message);
  }, [announce]);

  // iOS has no live regions, so VoiceOver needs an explicit announcement.
  useEffect(() => {
    if (errorMessage && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(errorMessage);
  }, [errorMessage]);

  const signInWithApple = () => {
    setNotice(null);
    actions.signInWithApple();
  };
  const signInWithGoogle = () => {
    setNotice(null);
    actions.signInWithGoogle();
  };
  const skip = () => {
    setNotice(null);
    actions.skip();
  };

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
              onPress={skip}
              disabled={actions.isBusy}
              busy={actions.isGuestPending}
            />
          )}
        </View>

        <View style={styles.body}>
          <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
            {SIGN_IN_COPY.title}
          </Text>

          {notice ? (
            <Text
              testID="sign-in-notice"
              style={[styles.notice, { color: theme.text, borderColor: theme.backgroundSelected }]}>
              {notice}
            </Text>
          ) : null}

          {appleAvailable ? (
            <AppleSignInButton onPress={signInWithApple} disabled={actions.isBusy} busy={actions.isApplePending} />
          ) : null}

          <OnboardingButton
            label={actions.isGooglePending ? SIGN_IN_COPY.openingGoogle : SIGN_IN_COPY.continueWithGoogle}
            variant="secondary"
            icon={<GoogleMark size={20} />}
            onPress={signInWithGoogle}
            disabled={actions.isBusy}
            busy={actions.isGooglePending}
          />

          <OnboardingButton
            label={SIGN_IN_COPY.continueWithPhone}
            variant="secondary"
            icon={<Phone size={20} color={Colors.dark.text} aria-hidden />}
            onPress={() => router.push({ pathname: ROUTES.signInPhone, params: fromAccount ? { from: origin } : {} })}
            disabled={actions.isBusy}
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
      {/* Screen readers only: the notice above (silent toast, no bubble). */}
      <ComingSoonToast toast={toast} />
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
  notice: {
    fontFamily: Fonts.sans,
    fontSize: SIGN_IN_LAYOUT.errorFontSize,
    lineHeight: 21,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});
