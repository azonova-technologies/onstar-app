import { useRouter, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { PENDING_FEATURE_COPY_BACK, PENDING_FEATURE_LAYOUT } from '@/constants/pending-features';
import { ROUTES } from '@/constants/routes';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PendingFeatureScreenProps = {
  title: string;
  body: string;
  /** Pushed screens (Series, Search…) get a back button; tab screens don't need one. */
  showBack?: boolean;
  /** Where Back goes with nothing behind (opened by URL). Defaults to Home; Profile's stubs pass Profile (6.1-D). */
  backFallback?: Href;
};

/** Minimal destination so navigation is testable before the target feature exists. */
export function PendingFeatureScreen({ title, body, showBack = false, backFallback = ROUTES.home }: PendingFeatureScreenProps) {
  const theme = useTheme();
  const router = useRouter();

  // Opened directly by URL on web → nothing to go back to, so fall back to Home (or `backFallback`).
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(backFallback));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      {showBack ? (
        <View style={styles.header}>
          <BackButton label={PENDING_FEATURE_COPY_BACK} onPress={goBack} />
        </View>
      ) : null}
      <View style={styles.container}>
        <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
          {title}
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.two,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: PENDING_FEATURE_LAYOUT.titleFontSize,
    fontWeight: '700',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: PENDING_FEATURE_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
});
