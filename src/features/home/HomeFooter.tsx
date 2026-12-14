import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ComingSoonButton } from '@/components/ComingSoonButton';
import { GradientBox } from '@/components/ui/gradient';
import { Wordmark } from '@/components/ui/Wordmark';
import { HOME_FOOTER_COPY, HOME_FOOTER_LINKS, HOME_LAYOUT } from '@/constants/home';
import { Colors, FontFamily, Gradients, Spacing, Type } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type HomeFooterProps = {
  year: number;
};

/**
 * Single Home footer: charcoal gradient, brand + tagline left, vertical legal links, store CTAs.
 * Replaces the old WordmarkFooter + duplicate brand strip.
 */
export function HomeFooter({ year }: HomeFooterProps) {
  const router = useRouter();

  return (
    <GradientBox gradient={Gradients.footer} style={styles.wrap}>
      <View testID="home-footer" role="contentinfo" style={styles.footer}>
        <View style={styles.inner}>
          <View style={styles.brandCol}>
            <Wordmark logo heading={false} size={48} />
            <Text style={[Type.title2, styles.tagline]}>{HOME_FOOTER_COPY.tagline}</Text>
            <Text style={[Type.caption, { color: Colors.dark.textTertiary }]}>{HOME_FOOTER_COPY.copyright(year)}</Text>
          </View>

          <View testID="footer-links" role="navigation" aria-label={HOME_FOOTER_COPY.linksLabel} style={styles.linksCol}>
            <Text style={[Type.caption, styles.colHeading]}>{HOME_FOOTER_COPY.companyHeading}</Text>
            {HOME_FOOTER_LINKS.map((link) => (
              <Pressable
                key={link.label}
                role="link"
                onPress={() => router.push(link.href)}
                style={(state: PressableInteractionState) => [styles.link, { opacity: pressableOpacity(state) }]}>
                <Text style={styles.linkLabel}>{link.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.apps}>
            <Text style={[Type.caption, styles.colHeading]}>{HOME_FOOTER_COPY.getAppHeading}</Text>
            <ComingSoonButton label={HOME_FOOTER_COPY.iosApp} variant="secondary" />
            <ComingSoonButton label={HOME_FOOTER_COPY.androidApp} variant="secondary" />
          </View>
        </View>
      </View>
    </GradientBox>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  footer: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingTop: Spacing.six,
    paddingBottom: Spacing.six,
  },
  inner: {
    width: '100%',
    maxWidth: HOME_LAYOUT.maxContentWidth,
    paddingHorizontal: HOME_LAYOUT.wideGutter,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.five,
  },
  brandCol: {
    gap: Spacing.three,
    maxWidth: 320,
    flex: 1,
    minWidth: 220,
  },
  tagline: {
    color: Colors.dark.textSecondary,
    fontFamily: FontFamily.textMedium,
  },
  linksCol: {
    gap: Spacing.one,
    minWidth: 140,
  },
  colHeading: {
    color: Colors.dark.textTertiary,
    marginBottom: Spacing.two,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    fontSize: 11,
  },
  link: {
    minHeight: 36,
    justifyContent: 'center',
  },
  linkLabel: {
    fontFamily: FontFamily.textMedium,
    fontSize: HOME_LAYOUT.smallFontSize + 1,
    color: Colors.dark.textSecondary,
  },
  apps: {
    gap: Spacing.two,
    minWidth: 180,
  },
});
