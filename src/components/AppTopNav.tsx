import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { TopNavAvatar } from '@/components/TopNavAvatar';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { VipButton } from '@/components/ui/VipButton';
import { Wordmark } from '@/components/ui/Wordmark';
import { APP_NAV_COPY, APP_NAV_LAYOUT, TOP_NAV_LINKS } from '@/constants/app-nav';
import { ROUTES } from '@/constants/routes';
import { Colors, FontFamily, Glass, Layout, Radius, Spacing } from '@/constants/theme';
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

/** Desktop / tablet: floating pill glass nav (≥ 768 px). */
export function AppTopNav({ active, topInset, overlay = false, onSearch }: AppTopNavProps) {
  const theme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const solidAfterScroll = useNavChrome((state) => state.solid);
  const transparent = overlay && !solidAfterScroll;
  const compact = width < Layout.breakpoints.desktop;
  const anchors = useAnchorReport(width);

  const chrome = (
    <View style={[styles.row, compact ? styles.rowCompact : null]}>
      <Pressable
        role="link"
        aria-label={APP_NAV_COPY.homeLink}
        testID="top-nav-home-link"
        onPress={() => router.navigate(ROUTES.home)}
        style={(state: PressableInteractionState) => ({ opacity: pressableOpacity(state) })}>
        <Wordmark logo heading={false} size={compact ? APP_NAV_LAYOUT.compactBrandFontSize : APP_NAV_LAYOUT.brandFontSize} />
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
              style={[styles.link, compact ? styles.linkCompact : null, isActive ? styles.linkActive : null]}>
              {(state: PressableInteractionState) => (
                <Text testID={`top-nav-link-${link.id}`} style={[styles.linkLabel, compact ? styles.linkLabelCompact : null, navLinkTextStyle(isActive, state)]}>
                  {link.label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.actions, compact ? styles.actionsCompact : null]}>
        <Pressable
          ref={anchors.refFor('search')}
          role="button"
          aria-label={APP_NAV_COPY.search}
          onPress={onSearch ?? (() => router.push(ROUTES.search))}
          style={(state: PressableInteractionState) => [compact ? styles.searchIcon : styles.search, { opacity: pressableOpacity(state) }]}>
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
              backgroundColor: active === 'profile' ? Colors.dark.accentSoft : Glass.fill,
              opacity: pressableOpacity(state),
            },
          ]}>
          <TopNavAvatar />
        </Pressable>
      </View>
    </View>
  );

  return (
    <View
      testID="app-top-nav"
      onLayout={anchors.report}
      role="navigation"
      aria-label={APP_NAV_COPY.mainNavLabel}
      style={[styles.dock, compact ? styles.dockCompact : null, overlay ? styles.overlay : null, { paddingTop: Math.max(topInset, Spacing.two) }]}>
      <GlassSurface intensity={transparent ? Glass.blurSoft : Glass.blur} strong={!transparent} style={styles.pill}>
        {chrome}
      </GlassSurface>
    </View>
  );
}

type Measurable = { measureInWindow?: (callback: (x: number, y: number, width: number) => void) => void };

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

/** Active = Glacier text; hover lifts opacity (no underline box). */
export function navLinkTextStyle(isActive: boolean, { hovered, pressed }: PressableInteractionState) {
  if (isActive) return { color: Colors.dark.accentText, fontFamily: FontFamily.textBold };
  const lifted = hovered || pressed;
  return {
    color: Colors.dark.text,
    fontFamily: FontFamily.textSemiBold,
    opacity: lifted ? 1 : APP_NAV_LAYOUT.linkIdleOpacity,
  };
}

const styles = StyleSheet.create({
  dock: {
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.two,
    backgroundColor: Colors.dark.transparent,
  },
  dockCompact: { paddingHorizontal: Spacing.three },
  pill: {
    borderRadius: Radius.pill,
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
  },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  searchIcon: {
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    backgroundColor: Glass.disc,
  },
  row: {
    width: '100%',
    minHeight: APP_NAV_LAYOUT.topNavHeight - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.one,
  },
  links: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginLeft: Spacing.two,
  },
  linksCompact: { gap: Spacing.half, marginLeft: 0 },
  rowCompact: { paddingHorizontal: Spacing.three, gap: Spacing.one },
  linkCompact: { paddingHorizontal: APP_NAV_LAYOUT.compactLinkPaddingX },
  linkLabelCompact: { fontSize: APP_NAV_LAYOUT.compactLinkFontSize },
  link: {
    minHeight: APP_NAV_LAYOUT.controlHeight - 4,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  linkActive: {
    backgroundColor: Glass.highlight,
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
  actionsCompact: { flexShrink: 0, flexGrow: 1 },
  search: {
    flexShrink: 1,
    minWidth: 0,
    width: APP_NAV_LAYOUT.searchMinWidth,
    height: APP_NAV_LAYOUT.controlHeight - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: Colors.dark.searchField,
  },
  searchPlaceholder: {
    flexShrink: 1,
    fontFamily: FontFamily.textMedium,
    fontSize: APP_NAV_LAYOUT.linkFontSize,
  },
  avatar: {
    width: APP_NAV_LAYOUT.avatarSize - 4,
    height: APP_NAV_LAYOUT.avatarSize - 4,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
