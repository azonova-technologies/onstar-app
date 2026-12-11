import { fireEvent, render, screen } from '@testing-library/react-native';

import { StyleSheet } from 'react-native';

import { AppTopNav } from '@/components/AppTopNav';
import { APP_NAV_COPY } from '@/constants/app-nav';
import { ROUTES } from '@/constants/routes';
import { Colors } from '@/constants/theme';

const mockRouter = { navigate: jest.fn(), push: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

describe('AppTopNav', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the desktop links with the current tab selected', async () => {
    await render(<AppTopNav active="my-list" topInset={0} />);

    expect(screen.getByTestId('app-top-nav')).toHaveProp('aria-label', APP_NAV_COPY.mainNavLabel);
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('tab', { name: 'My List' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Home' })).not.toBeSelected();
    expect(screen.getByRole('tab', { name: 'Categories' })).not.toBeSelected();
  });

  it('colours only the current link blue, with no box behind any link', async () => {
    for (const link of ['home', 'for-you', 'browse', 'my-list', 'rewards'] as const) {
      await render(<AppTopNav active={link} topInset={0} />);
      for (const other of ['home', 'for-you', 'browse', 'my-list', 'rewards'] as const) {
        const style = StyleSheet.flatten(screen.getByTestId(`top-nav-link-${other}`).props.style);
        expect(style.color).toBe(other === link ? Colors.dark.accentText : Colors.dark.text);
      }
      for (const tab of screen.getAllByRole('tab')) expect(StyleSheet.flatten(tab.props.style)?.backgroundColor).toBeUndefined();
    }
  });

  it('links the logo and name to Home', async () => {
    await render(<AppTopNav active={null} topInset={0} />);
    await fireEvent.press(screen.getByRole('link', { name: APP_NAV_COPY.homeLink }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
  });

  it('can show no link as current (Series page, 3.1-P)', async () => {
    await render(<AppTopNav active={null} topInset={0} />);
    for (const tab of screen.getAllByRole('tab')) expect(tab).not.toBeSelected();
  });

  it('navigates from links, search and the avatar', async () => {
    await render(<AppTopNav active="home" topInset={0} />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Rewards' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.rewards);

    await fireEvent.press(screen.getByRole('tab', { name: 'For You' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.forYou);

    await fireEvent.press(screen.getByRole('tab', { name: 'Categories' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.categories);

    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.search }));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.search);

    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.profile }));
    expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.profile);
  });

  it('shows Browse as current on the Search page and lets it handle the search field', async () => {
    const onSearch = jest.fn();
    await render(<AppTopNav active="browse" topInset={0} onSearch={onSearch} />);

    expect(screen.getByRole('tab', { name: 'Categories' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Home' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.search }));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('shows the VIP button, which opens Subscriptions', async () => {
    await render(<AppTopNav active="home" topInset={0} />);

    await fireEvent.press(screen.getByRole('button', { name: 'VIP subscriptions' }));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.subscription);
  });
});
