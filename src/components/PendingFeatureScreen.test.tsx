import { fireEvent, render, screen } from '@testing-library/react-native';

import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY_BACK } from '@/constants/pending-features';
import { ROUTES } from '@/constants/routes';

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
});
