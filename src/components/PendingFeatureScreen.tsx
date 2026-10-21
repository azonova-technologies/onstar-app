import { StyleSheet, Text, View } from 'react-native';

import { PENDING_FEATURE_LAYOUT } from '@/constants/pending-features';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PendingFeatureScreenProps = {
  title: string;
  body: string;
};

/** Minimal destination so splash routing is verifiable before the target feature exists. */
export function PendingFeatureScreen({ title, body }: PendingFeatureScreenProps) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
        {title}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
