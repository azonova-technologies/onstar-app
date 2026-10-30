import { fireEvent, render, screen } from '@testing-library/react-native';

import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY_BACK } from '@/constants/pending-features';
import { ROUTES } from '@/constants/routes';
import DeleteAccountRoute from '../app/delete-account';

const mockRouter = { canGoBack: jest.fn(), back: jest.fn(), replace: jest.fn() };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

describe('PendingFeatureScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the title as the page heading, without Back on tab screens', async () => {
    await render(<PendingFeatureScreen title="Rewards" body="Later." />);

    expect(screen.getByRole('heading', { name: 'Rewards' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: PENDING_FEATURE_COPY_BACK })).toBeNull();
  });

  it('goes back when there is history', async () => {
    mockRouter.canGoBack.mockReturnValue(true);
    await render(<PendingFeatureScreen title="Series" body="Later." showBack />);

    await fireEvent.press(screen.getByRole('button', { name: PENDING_FEATURE_COPY_BACK }));

    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('falls back to Home when opened directly', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await render(<PendingFeatureScreen title="Series" body="Later." showBack />);

    await fireEvent.press(screen.getByRole('button', { name: PENDING_FEATURE_COPY_BACK }));

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.home);
  });

  it('falls back to the given screen, e.g. Profile for its stubs (6.1-D)', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await render(<PendingFeatureScreen title="Settings" body="Later." showBack backFallback={ROUTES.profile} />);

    await fireEvent.press(screen.getByRole('button', { name: PENDING_FEATURE_COPY_BACK }));

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
  });

  // Edit profile (6.3) and Feedback (6.4) are built: Profile opens no stubs any more.

  // Settings itself is built (6.2); its Delete account row opens this stub until 6.5.
  it('the Delete account stub opened from Settings has a heading and goes back to Settings (6.2-K)', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await render(<DeleteAccountRoute />);

    expect(screen.getByRole('heading', { name: 'Delete account' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: PENDING_FEATURE_COPY_BACK }));
    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.settings);
  });
});
