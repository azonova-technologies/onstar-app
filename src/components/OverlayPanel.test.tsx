import { fireEvent, render, screen } from '@testing-library/react-native';
import { useContext } from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';

import RewardsRoute from '@/app/(tabs)/rewards';
import SubscriptionRoute from '@/app/subscription';
import { OverlayPanel } from '@/components/OverlayPanel';
import { PanelBackLink } from '@/components/PanelBackLink';
import { PagePanel } from '@/components/PagePanel';
import { OVERLAY_LAYOUT } from '@/constants/app-nav';
import { PanelWidthContext, useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useNavChrome } from '@/store/nav-chrome';

jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }) }));
const mockClose = jest.fn();
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaView: View };
});
jest.mock('@/components/AppTopNav', () => {
  const { View } = jest.requireActual('react-native');
  return { AppTopNav: () => <View testID="app-top-nav" /> };
});
jest.mock('@/hooks/use-close-overlay', () => ({ useCloseOverlay: () => mockClose }));
jest.mock('@/features/home/HomeScreen', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { HomeScreen: () => <MockText testID="home-backdrop">Home</MockText> };
});
jest.mock('@/hooks/use-layout-metrics', () => {
  const actual = jest.requireActual('@/hooks/use-layout-metrics');
  return { ...actual, useLayoutMetrics: jest.fn(() => ({ isWide: true, contentWidth: 1440 })) };
});

const mockMetrics = useLayoutMetrics as jest.Mock;

function escape() {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key: 'Escape' });
  return event;
}

/** Reads the width the page inside is laid out to. */
function PanelWidthProbe() {
  return <Text testID="probe">{String(useContext(PanelWidthContext))}</Text>;
}

describe('OverlayPanel', () => {
  beforeEach(() => mockMetrics.mockReturnValue({ isWide: true, contentWidth: 1440 }));

  it('desktop: draws the page in a panel over Home, with no header of its own', async () => {
    await render(
      <OverlayPanel size="forYou" title="For You" onClose={jest.fn()} keyTarget={null}>
        <Text>feed</Text>
      </OverlayPanel>,
    );
    expect(screen.getByTestId('home-backdrop', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('overlay-panel')).toHaveProp('aria-label', 'For You');
    expect(screen.queryByLabelText(/OnStar/)).toBeNull();
  });

  it('closes on a click outside the panel, like a drop-down', async () => {
    const onClose = jest.fn();
    await render(
      <OverlayPanel size="myList" title="My List" onClose={onClose} keyTarget={null}>
        <Text>list</Text>
      </OverlayPanel>,
    );
    await fireEvent.press(screen.getByTestId('overlay-scrim', { includeHiddenElements: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('has a visible × beside its top-right corner that closes it', async () => {
    const onClose = jest.fn();
    await render(
      <OverlayPanel size="forYou" title="For You" onClose={onClose} keyTarget={null}>
        <Text>feed</Text>
      </OverlayPanel>,
    );
    expect(screen.getByTestId('overlay-panel')).toHaveProp('role', 'region');
    await fireEvent.press(screen.getByRole('button', { name: 'Close For You' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Esc, unless the page handles Esc itself', async () => {
    const target = new EventTarget();
    const onClose = jest.fn();
    const { unmount } = await render(
      <OverlayPanel size="myList" title="My List" onClose={onClose} keyTarget={target}>
        <Text>list</Text>
      </OverlayPanel>,
    );
    target.dispatchEvent(escape());
    expect(onClose).toHaveBeenCalledTimes(1);
    await unmount();

    const own = jest.fn();
    await render(
      <OverlayPanel size="search" title="Search" onClose={own} closeOnEscape={false} keyTarget={target}>
        <Text>search</Text>
      </OverlayPanel>,
    );
    target.dispatchEvent(escape());
    expect(own).not.toHaveBeenCalled();
  });

  it('leaves Esc to a dialog of the page that is open (Episodes side panel, Unlock)', async () => {
    const target = new EventTarget();
    const onClose = jest.fn();
    const querySelector = jest.fn(() => ({}));
    Object.defineProperty(globalThis, 'document', { value: { querySelector }, configurable: true });
    try {
      await render(
        <OverlayPanel size="forYou" title="For You" onClose={onClose} keyTarget={target}>
          <Text>feed</Text>
        </OverlayPanel>,
      );
      target.dispatchEvent(escape());
      expect(onClose).not.toHaveBeenCalled();
      expect(querySelector).toHaveBeenCalledWith(expect.stringContaining('[role="dialog"]'));
    } finally {
      delete (globalThis as { document?: unknown }).document;
    }
  });

  it('lays the page out to the panel, not the window', async () => {
    const window = Dimensions.get('window');
    jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, width: 1440, height: 900 });
    await render(
      <OverlayPanel size="profile" title="Profile" onClose={jest.fn()} keyTarget={null}>
        <PanelWidthProbe />
      </OverlayPanel>,
    );
    // useLayoutMetrics reads this on wide windows (see its test): the page's own panel width.
    expect(screen.getByTestId('probe')).toHaveTextContent(String(OVERLAY_LAYOUT.width.profile));
    jest.restoreAllMocks();
  });

  it('drops down under its top-bar item, with the pointer on it and the × on the free side', async () => {
    const window = Dimensions.get('window');
    jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, width: 1440, height: 900 });
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style);
    const close = () => flat('overlay-close');

    // "Rewards" at x 600–680 (centre 640): the notice panel (560) centres on it; × on the right.
    useNavChrome.getState().setAnchor('rewards', { x: 600, width: 80 });
    const { unmount } = await render(
      <OverlayPanel size="notice" title="Rewards" anchor="rewards" onClose={jest.fn()} keyTarget={null}>
        <Text>soon</Text>
      </OverlayPanel>,
    );
    expect(flat('overlay-frame').marginLeft).toBe(640 - 280);
    expect(flat('overlay-caret').left).toBe(280 - OVERLAY_LAYOUT.caret / 2);
    expect(close().left).toBe('100%');
    await unmount();

    // The avatar at the far right: the panel stays inside the window and the × moves to its left.
    useNavChrome.getState().setAnchor('profile', { x: 1380, width: 40 });
    await render(
      <OverlayPanel size="profile" title="Profile" anchor="profile" onClose={jest.fn()} keyTarget={null}>
        <Text>me</Text>
      </OverlayPanel>,
    );
    const left = 1440 - OVERLAY_LAYOUT.edge - OVERLAY_LAYOUT.width.profile;
    expect(flat('overlay-frame').marginLeft).toBe(left);
    expect(flat('overlay-caret').left).toBe(left + OVERLAY_LAYOUT.width.profile - OVERLAY_LAYOUT.radius - OVERLAY_LAYOUT.caret - left);
    expect(close().right).toBe('100%');
    jest.restoreAllMocks();
  });

  it('phone: the page itself, no panel and no Home behind', async () => {
    mockMetrics.mockReturnValue({ isWide: false, contentWidth: 390 });
    await render(
      <OverlayPanel size="forYou" title="For You" onClose={jest.fn()} keyTarget={null}>
        <Text>feed</Text>
      </OverlayPanel>,
    );
    expect(screen.getByText('feed')).toBeTruthy();
    expect(screen.queryByTestId('overlay-panel')).toBeNull();
    expect(screen.queryByTestId('home-backdrop', { includeHiddenElements: true })).toBeNull();
  });

  it('Rewards opens in the same panel; a click outside returns', async () => {
    await render(<RewardsRoute />);
    expect(screen.getByTestId('overlay-panel')).toHaveProp('aria-label', 'Rewards');
    await fireEvent.press(screen.getByTestId('overlay-scrim', { includeHiddenElements: true }));
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it('pages under Profile open in a panel the size of Profile\'s, a ‹ Profile back and a ×; phones get the page alone', async () => {
    mockMetrics.mockReturnValue({ isWide: true, contentWidth: 1440 });
    const onClose = jest.fn();
    const back = jest.fn();
    const page = (
      <PagePanel title="Settings" onClose={onClose}>
        <PanelBackLink label="Profile" onPress={back} />
      </PagePanel>
    );
    const { unmount } = await render(page);
    expect(screen.getByTestId('overlay-panel')).toHaveProp('aria-label', 'Settings');
    await fireEvent.press(screen.getByRole('button', { name: 'Back to Profile' }));
    expect(back).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Close Settings' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await unmount();

    mockMetrics.mockReturnValue({ isWide: false, contentWidth: 390 });
    const phone = await render(page);
    expect(screen.queryByTestId('overlay-panel')).toBeNull();
    expect(screen.getByRole('button', { name: 'Back to Profile' })).toBeTruthy();
    await phone.unmount();
  });

  it('the crown (Subscription) opens as a notice panel on desktop, and as its own page with Back on phones', async () => {
    const { unmount } = await render(<SubscriptionRoute />);
    expect(screen.getByTestId('overlay-panel')).toHaveProp('aria-label', 'Subscription');
    expect(screen.getByTestId('app-top-nav')).toBeTruthy();
    await unmount();

    mockMetrics.mockReturnValue({ isWide: false, contentWidth: 390 });
    await render(<SubscriptionRoute />);
    expect(screen.queryByTestId('overlay-panel')).toBeNull();
    expect(screen.getByRole('button', { name: /back/i })).toBeTruthy();
  });

});
