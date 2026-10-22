import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TabIcon } from '@/components/icons/TabIcon';
import { APP_NAV_COPY, APP_NAV_LAYOUT, APP_TABS } from '@/constants/app-nav';
import { Fonts } from '@/constants/theme';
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

/** Wireframe 2.1 bottom tabs (phones). Active tab = full-strength colour and bold label. */
export function AppTabBar({ activeTab, onSelect, bottomInset }: AppTabBarProps) {
  const theme = useTheme();

  return (
    <View
      testID="app-tab-bar"
      role="tablist"
      aria-label={APP_NAV_COPY.tabsLabel}
      style={[
        styles.bar,
        { backgroundColor: theme.background, borderTopColor: theme.backgroundSelected, paddingBottom: bottomInset },
      ]}>
      {APP_TABS.map((tab) => {
        const isActive = tab.name === activeTab;
        const color = isActive ? theme.text : theme.textSecondary;
        return (
          <Pressable
            key={tab.name}
            role="tab"
            aria-selected={isActive}
            aria-label={tab.label}
            onPress={() => onSelect(tab)}
            style={(state: PressableInteractionState) => [styles.tab, { opacity: pressableOpacity(state) }]}>
            <TabIcon name={tab.icon} color={color} />
            <Text aria-hidden style={[styles.label, { color, fontWeight: isActive ? '700' : '500' }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    height: APP_NAV_LAYOUT.tabBarHeight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: APP_NAV_LAYOUT.tabLabelFontSize,
  },
});
