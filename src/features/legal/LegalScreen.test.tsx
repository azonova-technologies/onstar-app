import type { Session } from '@supabase/supabase-js';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { LEGAL_PAGES } from '@/constants/legal';
import { ROUTES } from '@/constants/routes';
import { SIGN_IN_COPY } from '@/constants/sign-in';
import { LegalScreen } from '@/features/legal/LegalScreen';
import { useAuthStore } from '@/store/auth';

const mockRouter = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
// The auth store (6.2-I) imports the Supabase client, which needs env values Jest doesn't have.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('LegalScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ session: null, status: 'ready' });
  });

  it('renders the page title as a heading and every paragraph', async () => {
    await render(<LegalScreen page={LEGAL_PAGES.terms} />);

    expect(screen.getByRole('heading', { name: LEGAL_PAGES.terms.title })).toBeTruthy();
    for (const paragraph of LEGAL_PAGES.terms.paragraphs) {
      expect(screen.getByText(paragraph)).toBeTruthy();
    }
  });

  it('goes back when there is history', async () => {
    await render(<LegalScreen page={LEGAL_PAGES.privacy} />);

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));

    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('falls back to Sign in when opened directly', async () => {
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await render(<LegalScreen page={LEGAL_PAGES.privacy} />);

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.signIn);
  });

  it('falls back to the Settings legal links when opened directly while signed in (6.2-I)', async () => {
    await act(async () =>
      useAuthStore.setState({ session: { user: { id: 'u1' } } as unknown as Session, status: 'ready' }),
    );
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await render(<LegalScreen page={LEGAL_PAGES.terms} />);

    await fireEvent.press(screen.getByRole('button', { name: SIGN_IN_COPY.back }));

    expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.legal);
  });
});
