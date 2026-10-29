import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { LEGAL_LAYOUT } from '@/constants/legal';
import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/store/auth';
import type { LegalPageContent } from '@/types/legal';

type LegalScreenProps = {
  page: LegalPageContent;
};

/** Static Terms / Privacy page. Scrolls so long final copy fits small phones. */
export function LegalScreen({ page }: LegalScreenProps) {
  const theme = useTheme();
  const router = useRouter();

  const hasSession = useAuthStore((state) => state.session !== null);

  // Opened directly by URL on web → nothing to go back to: Settings' legal links when signed in
  // (6.2-I), else Sign in, where these are linked from (1.3).
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace(hasSession ? ROUTES.legal : ROUTES.signIn);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <BackButton label={SIGN_IN_COPY.back} onPress={goBack} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
            {page.title}
          </Text>
          {page.paragraphs.map((paragraph) => (
            <Text key={paragraph} style={[styles.body, { color: theme.textSecondary }]}>
              {paragraph}
            </Text>
          ))}
        </View>
      </ScrollView>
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
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  column: {
    width: '100%',
    maxWidth: LEGAL_LAYOUT.maxContentWidth,
    gap: Spacing.three,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: LEGAL_LAYOUT.titleFontSize,
    fontWeight: '800',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: LEGAL_LAYOUT.bodyFontSize,
    lineHeight: LEGAL_LAYOUT.bodyLineHeight,
  },
});
