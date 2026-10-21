import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import { subscribeToAuthChanges, useAuthStore } from '@/store/auth';

type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;

const mockUnsubscribe = jest.fn();
let mockListener: AuthListener | undefined;

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: jest.fn((listener: AuthListener) => {
        mockListener = listener;
        return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
      }),
    },
  },
}));

const user: User = {
  id: 'user-1',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-10-21T00:00:00Z',
  is_anonymous: true,
};
const session: Session = { access_token: 'access', refresh_token: 'refresh', expires_in: 3600, token_type: 'bearer', user };

describe('auth store', () => {
  beforeEach(() => {
    mockListener = undefined;
    mockUnsubscribe.mockClear();
    useAuthStore.setState({ session: null, status: 'restoring' });
  });

  it('starts out restoring with no session', () => {
    expect(useAuthStore.getState()).toMatchObject({ session: null, status: 'restoring' });
  });

  it('becomes ready with no session when nothing was stored', () => {
    subscribeToAuthChanges();
    mockListener?.('INITIAL_SESSION', null);

    expect(useAuthStore.getState()).toMatchObject({ session: null, status: 'ready' });
  });

  it('mirrors sign-in and sign-out events', () => {
    subscribeToAuthChanges();

    mockListener?.('SIGNED_IN', session);
    expect(useAuthStore.getState().session).toBe(session);

    mockListener?.('SIGNED_OUT', null);
    expect(useAuthStore.getState().session).toBeNull();
  });

  it('unsubscribes from Supabase on cleanup', () => {
    const unsubscribe = subscribeToAuthChanges();
    unsubscribe();

    expect(supabase.auth.onAuthStateChange).toHaveBeenCalled();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
