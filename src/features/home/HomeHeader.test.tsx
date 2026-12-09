import { fireEvent, render, screen } from '@testing-library/react-native';

import { APP_NAV_COPY } from '@/constants/app-nav';
import { HOME_COPY } from '@/constants/home';
import { ROUTES } from '@/constants/routes';
import { HomeHeader } from '@/features/home/HomeHeader';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate, push: mockNavigate }) }));

describe('HomeHeader', () => {
  it('shows only the logo, search and the VIP icon (no coins), and VIP opens Subscriptions', async () => {
    const onSearch = jest.fn();
    await render(<HomeHeader onSearch={onSearch} topInset={0} solid={false} />);

    expect(screen.getByRole('heading', { name: HOME_COPY.brand })).toHaveProp('aria-level', 1);
    expect(screen.queryByRole('img', { name: /coins/ })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.search }));
    expect(onSearch).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'VIP subscriptions' }));
    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.subscription);
  });
});
