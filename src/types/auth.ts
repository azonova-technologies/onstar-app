import type { Session } from '@supabase/supabase-js';

/** `restoring` until Supabase reports the stored session (INITIAL_SESSION); `ready` afterwards. */
export type AuthStatus = 'restoring' | 'ready';

export type AuthState = {
  session: Session | null;
  status: AuthStatus;
  setSession: (session: Session | null) => void;
};

/**
 * Where Sign in was opened from: first launch (1.3), Profile's guest card (6.1-J), Settings (6.2-J),
 * Edit profile (6.3-G), Feedback (6.4-H) or Delete account (6.5-G).
 */
export type SignInOrigin = 'launch' | 'profile' | 'settings' | 'editProfile' | 'feedback' | 'deleteAccount';

/** A closed or dismissed Google window or Apple sheet is not an error — the user just stays on Sign in. */
export type SignInOutcome = 'signed-in' | 'cancelled';

export type OAuthRedirectParams = {
  code: string | null;
  error: string | null;
  /** Supabase's machine-readable code, e.g. `identity_already_exists`. */
  errorCode: string | null;
};

export type SignInActions = {
  signInWithApple: () => void;
  signInWithGoogle: () => void;
  skip: () => void;
  isApplePending: boolean;
  isGooglePending: boolean;
  isGuestPending: boolean;
  /** Either action in flight — both buttons lock so two sign-ins can't race. */
  isBusy: boolean;
  /** User-facing message for the most recent failure, or null. */
  errorMessage: string | null;
};
