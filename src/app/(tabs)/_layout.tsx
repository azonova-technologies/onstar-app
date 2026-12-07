import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { AppTabBar } from '@/components/AppTabBar';
import { AppTopNav } from '@/components/AppTopNav';
import { InactiveTabGuard } from '@/components/InactiveTabGuard';
import { APP_TABS } from '@/constants/app-nav';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import type { AppTabName } from '@/types/app-nav';

function isAppTabName(name: string): name is AppTabName {
  return APP_TABS.some((tab) => tab.name === name);
}

/** Bottom tabs on phones; the same navigator draws the desktop top bar at ≥ 768 px. */
export default function TabsLayout() {
  const { isWide, contentWidth } = useLayoutMetrics();

  const renderBar = ({ state, navigation, insets }: BottomTabBarProps) => {
    // Static web HTML can't know the width: draw no bar rather than the wrong one for a frame.
    if (contentWidth === null) return null;
    const routeName = state.routes[state.index]?.name ?? '';
    const activeTab: AppTabName = isAppTabName(routeName) ? routeName : 'home';
    return isWide ? (
      <AppTopNav active={activeTab} topInset={insets.top} overlay={activeTab === 'home'} />
    ) : (
      <AppTabBar
        activeTab={activeTab}
        bottomInset={insets.bottom}
        onSelect={(tab) => navigation.navigate(tab.name)}
      />
    );
  };

  return (
    <Tabs
      tabBar={renderBar}
      // Hidden tabs stay mounted; keep their controls out of the keyboard order on web.
      screenLayout={({ children }) => <InactiveTabGuard>{children}</InactiveTabGuard>}
      screenOptions={{ headerShown: false, tabBarPosition: isWide ? 'top' : 'bottom' }}>
      {APP_TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}
