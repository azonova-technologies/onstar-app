import { ROUTES } from '@/constants/routes';
import { resolvePostSignInRoute } from '@/features/sign-in/resolve-post-sign-in-route';

const mockGetSession = jest.fn();
const mockFetchPreferences = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: () => mockGetSession() } } }));
jest.mock('@/lib/profile-preferences', () => ({ fetchPreferences: (id: string) => mockFetchPreferences(id) }));

describe('resolvePostSignInRoute (launch origin)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null });
  });

  it('sends a returning user whose profile already has genres to Home', async () => {
    mockFetchPreferences.mockResolvedValue({ genres: ['romance'], languages: [] });
    await expect(resolvePostSignInRoute()).resolves.toBe(ROUTES.home);
    expect(mockFetchPreferences).toHaveBeenCalledWith('u1');
  });

  it('sends a new user with no genres to the Taste picker', async () => {
    mockFetchPreferences.mockResolvedValue({ genres: [], languages: [] });
    await expect(resolvePostSignInRoute()).resolves.toBe(ROUTES.tastePicker);
  });

  it('fails safe to the Taste picker when the profile cannot be read', async () => {
    mockFetchPreferences.mockRejectedValue(new Error('offline'));
    await expect(resolvePostSignInRoute()).resolves.toBe(ROUTES.tastePicker);
  });

  it('fails safe to the Taste picker when there is no session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    await expect(resolvePostSignInRoute()).resolves.toBe(ROUTES.tastePicker);
    expect(mockFetchPreferences).not.toHaveBeenCalled();
  });
});
