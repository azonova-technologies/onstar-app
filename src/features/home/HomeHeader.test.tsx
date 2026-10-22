import { fireEvent, render, screen } from '@testing-library/react-native';

import { APP_NAV_COPY, DUMMY_COIN_BALANCE } from '@/constants/app-nav';
import { HOME_COPY } from '@/constants/home';
import { HomeHeader } from '@/features/home/HomeHeader';

describe('HomeHeader', () => {
  it('shows the brand as the page heading, the coin balance and search', async () => {
    const onSearch = jest.fn();
    await render(<HomeHeader onSearch={onSearch} />);

    expect(screen.getByRole('heading', { name: HOME_COPY.brand })).toHaveProp('aria-level', 1);
    expect(screen.getByRole('img', { name: APP_NAV_COPY.coinBalanceLabel(DUMMY_COIN_BALANCE) })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: APP_NAV_COPY.search }));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });
});
