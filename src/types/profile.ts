/** Who the Profile header shows (6.1-A, B). */
export type ProfileIdentity =
  /** Supabase hasn't reported the stored session yet. */
  | { kind: 'restoring' }
  /** Anonymous Supabase user (1.3 Skip), or no session at all: the Sign in card. */
  | { kind: 'guest' }
  | {
      kind: 'signedIn';
      /** Google name, or the email when Google sent no name (6.1-L). */
      name: string;
      /** The second line; null when the email is already the name line. */
      email: string | null;
      photoUrl: string | null;
      /** One or two letters for the photo fallback. */
      initials: string;
    };

/** Wireframe 6.1 rows, top to bottom. */
export type ProfileRowId = 'wallet' | 'purchases' | 'rewards' | 'language' | 'feedback' | 'share';

export type ProfileRow = {
  id: ProfileRowId;
  label: string;
  /** Production-only rows: the "<feature> feature is coming soon" toast (6.1 demo constraint, 6.1-G). */
  comingSoon?: string;
};

/** Controls Profile returns focus to after Back from the screen they opened (6.1-M). */
export type ProfileFocusTarget = 'bell' | 'settings' | 'edit' | 'signIn' | ProfileRowId;
