import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ROUTES } from '@/constants/routes';
import { AUTH_CALLBACK_COPY, SIGN_IN_LAYOUT } from '@/constants/sign-in';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// WHY module scope: on web this page is the Google popup's final stop. This hands the redirect
// URL back to the Sign in tab (which exchanges the code) and lets it close the popup.
// No-op on native and during static rendering.
const popupHandoff = WebBrowser.maybeCompleteAuthSession();

/**
 * Landing route for the OAuth redirect. The code exchange always happens in Sign in (it holds
 * the PKCE verifier and the pending request). On Android the redirect can also arrive as a
 * deep link that pushes this screen, so we step back to Sign in instead of stranding the user.
 */
export function AuthCallbackScreen() {
  const theme = useTheme();
  const router = useRouter();
  const isPopup = popupHandoff.type === 'success';

  useEffect(() => {
    if (isPopup) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(ROUTES.signIn);
    }
  }, [isPopup, router]);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={theme.text} />
      <Text style={[styles.label, { color: theme.textSecondary }]}>{AUTH_CALLBACK_COPY.finishing}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: SIGN_IN_LAYOUT.errorFontSize,
  },
});
