import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { TopNavAvatar } from '@/components/TopNavAvatar';
import { VipButton } from '@/components/ui/VipButton';
import { Wordmark } from '@/components/ui/Wordmark';
import { APP_NAV_COPY, APP_NAV_LAYOUT, TOP_NAV_LINKS } from '@/constants/app-nav';
import { HOME_LAYOUT } from '@/constants/home';
import { ROUTES } from '@/constants/routes';
import { Colors, FontFamily, Fonts, Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import { useNavChrome, type NavAnchor } from '@/store/nav-chrome';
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
  const anchors = useAnchorReport(width);

  return (
    <View
      testID="app-top-nav"
      onLayout={anchors.report}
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
      <View style={[styles.row, compact ? styles.rowCompact : null]}>
        <Pressable
          role="link"
          aria-label={APP_NAV_COPY.homeLink}
          testID="top-nav-home-link"
          onPress={() => router.navigate(ROUTES.home)}
          style={(state: PressableInteractionState) => ({ opacity: pressableOpacity(state) })}>
          <Wordmark logo heading={false} size={APP_NAV_LAYOUT.brandFontSize} />
        </Pressable>

        <View role="tablist" aria-label={APP_NAV_COPY.tabsLabel} onLayout={anchors.report} style={[styles.links, compact ? styles.linksCompact : null]}>
          {TOP_NAV_LINKS.map((link) => {
            const isActive = link.id === active;
            return (
              <Pressable
                key={link.label}
                ref={anchors.refFor(link.id)}
                role="tab"
                aria-selected={isActive}
                onPress={() => router.navigate(link.href)}
                style={styles.link}>
                {(state: PressableInteractionState) => (
                  <Text testID={`top-nav-link-${link.id}`} style={[styles.linkLabel, compact ? styles.linkLabelCompact : null, navLinkTextStyle(isActive, state)]}>
                    {link.label}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          {/* WHY: a link to the Search page rather than a field typing in place (2.3 decision I). */}
          <Pressable
            ref={anchors.refFor('search')}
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
          <View ref={anchors.refFor('vip')}>
            <VipButton />
          </View>
          <Pressable
            ref={anchors.refFor('profile')}
            role="button"
            aria-label={APP_NAV_COPY.profile}
            onPress={() => router.navigate(ROUTES.profile)}
            style={(state: PressableInteractionState) => [
              styles.avatar,
              {
                borderColor: active === 'profile' ? Colors.dark.accentText : theme.borderStrong,
                borderWidth: active === 'profile' ? APP_NAV_LAYOUT.avatarActiveBorderWidth : APP_NAV_LAYOUT.borderWidth,
                backgroundColor: theme.backgroundElement,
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

type Measurable = { measureInWindow?: (callback: (x: number, y: number, width: number) => void) => void };

/**
 * Tells the drop-down panels where each item sits, so each opens under its own name. Several bars
 * can be mounted (hidden tabs keep theirs): a hidden one measures 0 wide and is ignored.
 */
function useAnchorReport(windowWidth: number) {
  const setAnchor = useNavChrome((state) => state.setAnchor);
  const nodes = useRef<Partial<Record<NavAnchor, Measurable | null>>>({});
  const report = useCallback(() => {
    for (const [id, node] of Object.entries(nodes.current)) {
      node?.measureInWindow?.((x, _y, w) => {
        if (w > 0) setAnchor(id as NavAnchor, { x: Math.round(x), width: Math.round(w) });
      });
    }
  }, [setAnchor]);
  const refFor = useCallback((id: NavAnchor) => (node: Measurable | null) => {
    nodes.current[id] = node;
  }, []);
  useEffect(report, [report, windowWidth]);
  return { report, refFor };
}

/**
 * No box for any state: the current link is the accent blue (the "Star" of the wordmark), the rest
 * white; hover lifts an inactive link to full opacity with a thin underline.
 */
export function navLinkTextStyle(isActive: boolean, { hovered, pressed }: PressableInteractionState) {
  if (isActive) return { color: Colors.dark.accentText, fontFamily: FontFamily.textBold };
  const lifted = hovered || pressed;
  return {
    color: Colors.dark.text,
    fontFamily: FontFamily.textSemiBold,
    opacity: lifted ? 1 : APP_NAV_LAYOUT.linkIdleOpacity,
    textDecorationLine: hovered ? ('underline' as const) : ('none' as const),
  };
}

const styles = StyleSheet.create({
  bar: {
    // Full width even inside a page that centres its children (Settings, Genre…).
    alignSelf: 'stretch',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  searchIcon: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  row: {
    width: '100%',
    // Same column and gutter as Home, so the logo lines up with the rail headings.
    maxWidth: HOME_LAYOUT.pageMaxWidth,
    minHeight: APP_NAV_LAYOUT.topNavHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.five,
  },
  links: {
    flexDirection: 'row',
    gap: APP_NAV_LAYOUT.linkGap,
    marginLeft: Spacing.four,
  },
  // Tablet widths: tighter links so search, VIP and the avatar still fit.
  linksCompact: { gap: APP_NAV_LAYOUT.compactLinkGap, marginLeft: 0 },
  rowCompact: { paddingHorizontal: Spacing.four, gap: Spacing.three - Spacing.one },
  linkLabelCompact: { fontSize: APP_NAV_LAYOUT.compactLinkFontSize },
  link: {
    minHeight: APP_NAV_LAYOUT.controlHeight,
    justifyContent: 'center',
  },
  linkLabel: {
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
