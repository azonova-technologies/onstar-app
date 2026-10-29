import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { HOME_LAYOUT } from '@/constants/home';
import { ROUTES } from '@/constants/routes';
import { LEGAL_LINKS_COPY, SETTINGS_COPY, SETTINGS_LAYOUT } from '@/constants/settings';
import { Fonts, Spacing } from '@/constants/theme';
import { SettingsRow } from '@/features/settings/SettingsRows';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';

const LINKS = [
  { id: 'terms', label: LEGAL_LINKS_COPY.terms, href: ROUTES.terms },
  { id: 'privacy', label: LEGAL_LINKS_COPY.privacy, href: ROUTES.privacy },
  { id: 'refundPolicy', label: LEGAL_LINKS_COPY.refundPolicy, href: ROUTES.refundPolicy },
] as const;

/** Settings' ABOUT row (6.2-I): the three documents, each on its existing page (1.3 / 2.1). */
export function LegalLinksScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { isWide } = useLayoutMetrics();
  const padding = isWide ? SETTINGS_LAYOUT.widePaddingHorizontal : HOME_LAYOUT.mobileGutter;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(ROUTES.settings));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.column}>
        <View style={styles.header}>
          <BackButton label={SETTINGS_COPY.back} onPress={goBack} />
        </View>
        <ScrollView>
          <Text
            role="heading"
            aria-level={1}
            style={[styles.title, { color: theme.text, paddingHorizontal: padding }]}>
            {LEGAL_LINKS_COPY.title}
          </Text>
          {LINKS.map((link) => (
            <SettingsRow
              key={link.id}
              testID={`legal-${link.id}`}
              label={link.label}
              role="link"
              padding={padding}
              onPress={() => router.push(link.href)}
            />
          ))}
        </ScrollView>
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
    maxWidth: SETTINGS_LAYOUT.wideMaxWidth,
  },
  header: {
    paddingHorizontal: Spacing.two,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: 24,
    fontWeight: '800',
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
});
