import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ComingSoonButton } from '@/components/ComingSoonButton';
import { HOME_FOOTER_COPY, HOME_FOOTER_LINKS, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type HomeFooterProps = {
  /** Rendered at render time, not module load, so a long-running tab shows the right year. */
  year: number;
};

/** Desktop footer (wireframe page 7). */
export function HomeFooter({ year }: HomeFooterProps) {
  const theme = useTheme();
  const router = useRouter();

  return (
    <View
      testID="home-footer"
      role="contentinfo"
      style={[styles.footer, { backgroundColor: theme.backgroundElement, borderTopColor: theme.backgroundSelected }]}>
      <View style={styles.row}>
        <View style={styles.brandBlock}>
          <Text style={[styles.brand, { color: theme.text }]}>{HOME_FOOTER_COPY.legalName}</Text>
          <Text style={[styles.copyright, { color: theme.textSecondary }]}>{HOME_FOOTER_COPY.copyright(year)}</Text>
        </View>

        <View testID="footer-links" role="navigation" aria-label={HOME_FOOTER_COPY.linksLabel} style={styles.links}>
          {HOME_FOOTER_LINKS.map((link) => (
            <Pressable
              key={link.label}
              role="link"
              onPress={() => router.push(link.href)}
              style={(state: PressableInteractionState) => [styles.link, { opacity: pressableOpacity(state) }]}>
              <Text style={[styles.linkLabel, { color: theme.text }]}>{link.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.apps}>
          <ComingSoonButton label={HOME_FOOTER_COPY.iosApp} variant="secondary" />
          <ComingSoonButton label={HOME_FOOTER_COPY.androidApp} variant="secondary" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.four,
  },
  row: {
    width: '100%',
    maxWidth: HOME_LAYOUT.maxContentWidth,
    paddingHorizontal: HOME_LAYOUT.wideGutter,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.four,
  },
  brandBlock: {
    gap: Spacing.half,
  },
  brand: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.bodyFontSize + 2,
    fontWeight: '800',
  },
  copyright: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  link: {
    minHeight: HOME_LAYOUT.minTouchTarget,
    justifyContent: 'center',
  },
  linkLabel: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize + 1,
    textDecorationLine: 'underline',
  },
  apps: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
