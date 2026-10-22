import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppTabBar } from '@/components/AppTabBar';
import { APP_NAV_COPY, APP_TABS } from '@/constants/app-nav';

describe('AppTabBar', () => {
  it('renders the five wireframe tabs with only the active one selected', async () => {
    await render(<AppTabBar activeTab="home" onSelect={jest.fn()} bottomInset={0} />);

    expect(screen.getByTestId('app-tab-bar')).toHaveProp('aria-label', APP_NAV_COPY.tabsLabel);
    expect(screen.getAllByRole('tab')).toHaveLength(APP_TABS.length);
    for (const tab of APP_TABS) expect(screen.getByRole('tab', { name: tab.label })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Rewards' })).not.toBeSelected();
  });

  it('reports the pressed tab', async () => {
    const onSelect = jest.fn();
    await render(<AppTabBar activeTab="home" onSelect={onSelect} bottomInset={0} />);

    await fireEvent.press(screen.getByRole('tab', { name: 'My List' }));

    expect(onSelect).toHaveBeenCalledWith(APP_TABS[2]);
  });

  it('pads for the home indicator', async () => {
    await render(<AppTabBar activeTab="profile" onSelect={jest.fn()} bottomInset={34} />);

    expect(screen.getByTestId('app-tab-bar')).toHaveStyle({ paddingBottom: 34 });
  });
});
