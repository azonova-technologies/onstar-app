import { fireEvent, render, screen } from '@testing-library/react-native';

import { ROUTES } from '@/constants/routes';
import { LEGAL_LINKS_COPY, SETTINGS_COPY } from '@/constants/settings';
import LegalRoute from '../../app/legal';

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: jest.fn(() => true) };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

describe('LegalLinksScreen (6.2-I)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('has a heading and links to the three existing pages', async () => {
    await render(<LegalRoute />);

    expect(screen.getByRole('heading', { name: LEGAL_LINKS_COPY.title })).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: LEGAL_LINKS_COPY.terms }));
    await fireEvent.press(screen.getByRole('link', { name: LEGAL_LINKS_COPY.privacy }));
    await fireEvent.press(screen.getByRole('link', { name: LEGAL_LINKS_COPY.refundPolicy }));

    expect(mockRouter.push.mock.calls).toEqual([[ROUTES.terms], [ROUTES.privacy], [ROUTES.refundPolicy]]);
  });

  it('goes back, or to Settings when opened directly', async () => {
    await render(<LegalRoute />);
    await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.back }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    mockRouter.canGoBack.mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole('button', { name: SETTINGS_COPY.back }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.settings);
  });
});
