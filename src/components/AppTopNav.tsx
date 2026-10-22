import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CoinPill } from '@/components/CoinPill';
import { ComingSoonButton } from '@/components/ComingSoonButton';
import { PersonIcon } from '@/components/icons/PersonIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { APP_NAV_COPY, APP_NAV_LAYOUT, ICON_SIZE, TOP_NAV_LINKS } from '@/constants/app-nav';
import { ROUTES } from '@/constants/routes';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { AppTabName } from '@/types/app-nav';
import type { PressableInteractionState } from '@/types/onboarding';

type AppTopNavProps = {
  activeTab: AppTabName;
  topInset: number;
};

/** Desktop / tablet web bar (≥ 768 px) that replaces the bottom tabs. */
export function AppTopNav({ activeTab, topInset }: AppTopNavProps) {
  const theme = useTheme();
  const router = useRouter();

  return (
    <View
      testID="app-top-nav"
      role="navigation"
      aria-label={APP_NAV_COPY.mainNavLabel}
      style={[
        styles.bar,
        { backgroundColor: theme.background, borderBottomColor: theme.backgroundSelected, paddingTop: topInset },
      ]}>
      <View style={styles.row}>
        <Text style={[styles.brand, { color: theme.text }]}>{APP_NAV_COPY.brand}</Text>

        <View role="tablist" aria-label={APP_NAV_COPY.tabsLabel} style={styles.links}>
          {TOP_NAV_LINKS.map((link) => {
            const isActive = link.tab === activeTab;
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
          {/* Search isn't built yet: this opens the Search screen rather than typing in place. */}
          <Pressable
            role="button"
            aria-label={APP_NAV_COPY.search}
            onPress={() => router.push(ROUTES.search)}
            style={(state: PressableInteractionState) => [
              styles.search,
              { borderColor: theme.text, opacity: pressableOpacity(state) },
            ]}>
            <SearchIcon color={theme.textSecondary} size={ICON_SIZE * 0.75} />
            <Text aria-hidden numberOfLines={1} style={[styles.searchPlaceholder, { color: theme.textSecondary }]}>
              {APP_NAV_COPY.searchPlaceholder}
            </Text>
          </Pressable>
          <CoinPill />
          <ComingSoonButton label={APP_NAV_COPY.getCoins} variant="primary" />
          <Pressable
            role="button"
            aria-label={APP_NAV_COPY.profile}
            onPress={() => router.navigate(ROUTES.profile)}
            style={(state: PressableInteractionState) => [
              styles.avatar,
              {
                borderColor: theme.text,
                backgroundColor: activeTab === 'profile' ? theme.backgroundSelected : theme.backgroundElement,
                opacity: pressableOpacity(state),
              },
            ]}>
            <PersonIcon color={theme.textSecondary} size={ICON_SIZE * 0.8} />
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
  row: {
    width: '100%',
    maxWidth: APP_NAV_LAYOUT.topNavMaxWidth,
    minHeight: APP_NAV_LAYOUT.topNavHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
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
