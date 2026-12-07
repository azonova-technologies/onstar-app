import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { TopNavAvatar } from '@/components/TopNavAvatar';
import { VipButton } from '@/components/ui/VipButton';
import { Wordmark } from '@/components/ui/Wordmark';
import { APP_NAV_COPY, APP_NAV_LAYOUT, TOP_NAV_LINKS } from '@/constants/app-nav';
import { ROUTES } from '@/constants/routes';
import { Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import { useNavChrome } from '@/store/nav-chrome';
import type { TopNavId } from '@/types/app-nav';
import type { PressableInteractionState } from '@/types/onboarding';

type AppTopNavProps = {
  /** The tab on screen, `browse` on the Search page, or null when no link is current (Series page). */
  active: TopNavId | null;
  topInset: number;
  /** Transparent over the Home hero until the page scrolls (then solid). Other pages are always solid. */
  overlay?: boolean;
  /** Search field press. Defaults to opening Search; the Search page passes "focus my field". */
  onSearch?: () => void;
};

/** Desktop / tablet web bar (≥ 768 px): replaces the bottom tabs, and tops the Search page. */
export function AppTopNav({ active, topInset, overlay = false, onSearch }: AppTopNavProps) {
  const theme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const solidAfterScroll = useNavChrome((state) => state.solid);
  const transparent = overlay && !solidAfterScroll;
  // Tablet widths: search collapses to an icon so the links, VIP and avatar all fit.
  const compact = width < Layout.breakpoints.desktop;

  return (
    <View
      testID="app-top-nav"
      role="navigation"
      aria-label={APP_NAV_COPY.mainNavLabel}
      style={[
        styles.bar,
        overlay ? styles.overlay : null,
        {
          backgroundColor: transparent ? Colors.dark.scrim : theme.background,
          borderBottomColor: transparent ? 'transparent' : theme.border,
          paddingTop: topInset,
        },
      ]}>
      <View style={styles.row}>
        <Wordmark heading={false} size={APP_NAV_LAYOUT.brandFontSize} />

        <View role="tablist" aria-label={APP_NAV_COPY.tabsLabel} style={styles.links}>
          {TOP_NAV_LINKS.map((link) => {
            const isActive = link.id === active;
            return (
              <Pressable
                key={link.label}
                role="tab"
                aria-selected={isActive}
                onPress={() => router.navigate(link.href)}
                style={(state: PressableInteractionState) => [
                  styles.link,
                  {
                    backgroundColor: isActive ? theme.backgroundSelected : 'transparent',
                    opacity: pressableOpacity(state),
                  },
                ]}>
                <Text style={[styles.linkLabel, { color: theme.text, fontWeight: isActive ? '700' : '500' }]}>
                  {link.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          {/* WHY: a link to the Search page rather than a field typing in place (2.3 decision I). */}
          <Pressable
            role="button"
            aria-label={APP_NAV_COPY.search}
            onPress={onSearch ?? (() => router.push(ROUTES.search))}
            style={(state: PressableInteractionState) => [
              compact ? styles.searchIcon : styles.search,
              { borderColor: theme.borderStrong, opacity: pressableOpacity(state) },
            ]}>
            <Search size={18} color={theme.textSecondary} aria-hidden />
            {compact ? null : (
              <Text aria-hidden numberOfLines={1} style={[styles.searchPlaceholder, { color: theme.textSecondary }]}>
                {APP_NAV_COPY.searchPlaceholder}
              </Text>
            )}
          </Pressable>
          <VipButton />
          <Pressable
            role="button"
            aria-label={APP_NAV_COPY.profile}
            onPress={() => router.navigate(ROUTES.profile)}
            style={(state: PressableInteractionState) => [
              styles.avatar,
              {
                borderColor: theme.borderStrong,
                backgroundColor: active === 'profile' ? theme.backgroundSelected : theme.backgroundElement,
                opacity: pressableOpacity(state),
              },
            ]}>
            <TopNavAvatar />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  searchIcon: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  row: {
    width: '100%',
    maxWidth: 1440,
    minHeight: APP_NAV_LAYOUT.topNavHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  brand: {
    fontFamily: Fonts.sans,
    fontSize: APP_NAV_LAYOUT.brandFontSize,
    fontWeight: '800',
  },
  links: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  link: {
    minHeight: APP_NAV_LAYOUT.controlHeight,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: Spacing.two,
    justifyContent: 'center',
  },
  linkLabel: {
    fontFamily: Fonts.sans,
    fontSize: APP_NAV_LAYOUT.linkFontSize,
  },
  actions: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.two,
  },
  search: {
    flexShrink: 1,
    minWidth: 0,
    width: APP_NAV_LAYOUT.searchMinWidth,
    height: APP_NAV_LAYOUT.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three - Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: APP_NAV_LAYOUT.borderWidth,
  },
  searchPlaceholder: {
    flexShrink: 1,
    fontFamily: Fonts.sans,
    fontSize: APP_NAV_LAYOUT.linkFontSize,
  },
  avatar: {
    width: APP_NAV_LAYOUT.avatarSize,
    height: APP_NAV_LAYOUT.avatarSize,
    borderRadius: APP_NAV_LAYOUT.avatarSize / 2,
    borderWidth: APP_NAV_LAYOUT.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
