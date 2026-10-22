import { fireEvent, render, screen } from '@testing-library/react-native';

import { APP_NAV_COPY } from '@/constants/app-nav';
import { HOME_FOOTER_COPY, HOME_FOOTER_LINKS } from '@/constants/home';
import { HomeFooter } from '@/features/home/HomeFooter';

const mockRouter = { push: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

describe('HomeFooter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the year, the footer links and coming-soon app buttons', async () => {
    await render(<HomeFooter year={2026} />);

    expect(screen.getByText(HOME_FOOTER_COPY.copyright(2026))).toBeTruthy();
    expect(screen.getByTestId('footer-links')).toHaveProp('aria-label', HOME_FOOTER_COPY.linksLabel);
    expect(screen.getByRole('button', { name: APP_NAV_COPY.comingSoonLabel(HOME_FOOTER_COPY.iosApp) })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: APP_NAV_COPY.comingSoonLabel(HOME_FOOTER_COPY.androidApp) }),
    ).toBeTruthy();
  });

  it('opens each footer link', async () => {
    await render(<HomeFooter year={2026} />);

    for (const link of HOME_FOOTER_LINKS) {
      await fireEvent.press(screen.getByRole('link', { name: link.label }));
      expect(mockRouter.push).toHaveBeenLastCalledWith(link.href);
    }
  });
});
