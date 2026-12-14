import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TabIcon } from '@/components/icons/TabIcon';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { APP_NAV_COPY, APP_NAV_LAYOUT, APP_TABS } from '@/constants/app-nav';
import { Colors, FontFamily, Glass, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { AppTab, AppTabName } from '@/types/app-nav';
import type { PressableInteractionState } from '@/types/onboarding';

type AppTabBarProps = {
  activeTab: AppTabName;
  onSelect: (tab: AppTab) => void;
  /** Home-indicator / gesture-bar inset. */
  bottomInset: number;
};

/** Floating glass capsule tab bar (phones). Active tab = filled Lucide + Glacier tint. */
export function AppTabBar({ activeTab, onSelect, bottomInset }: AppTabBarProps) {
  const theme = useTheme();

  return (
    <View
      testID="app-tab-bar"
      role="tablist"
      aria-label={APP_NAV_COPY.tabsLabel}
      style={[styles.dock, { paddingBottom: Math.max(bottomInset, Spacing.two) }]}>
      <GlassSurface intensity={Glass.blur} style={styles.capsule}>
        {APP_TABS.map((tab) => {
          const isActive = tab.name === activeTab;
          const color = isActive ? Colors.dark.accentText : theme.textSecondary;
          return (
            <Pressable
              key={tab.name}
              role="tab"
              aria-selected={isActive}
              aria-label={tab.label}
              onPress={() => onSelect(tab)}
              style={(state: PressableInteractionState) => [
                styles.tab,
                isActive ? styles.tabActive : null,
                { opacity: pressableOpacity(state) },
              ]}>
              <TabIcon name={tab.icon} color={color} active={isActive} />
              <Text
                aria-hidden
                style={[
                  styles.label,
                  { color, fontFamily: isActive ? FontFamily.textBold : FontFamily.textMedium },
                ]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    backgroundColor: Colors.dark.transparent,
  },
  capsule: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    borderRadius: Radius.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.one,
  },
  tab: {
    flex: 1,
    height: APP_NAV_LAYOUT.tabBarHeight - 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: Radius.pill,
  },
  tabActive: {
    backgroundColor: Glass.highlight,
  },
  label: {
    fontSize: APP_NAV_LAYOUT.tabLabelFontSize,
  },
});
