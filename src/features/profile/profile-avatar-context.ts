import { createContext } from 'react';

/** The signed-in viewer's photo or initials for the desktop top bar (6.3-P); null for guests. */
export type ProfileAvatarValue = { photoUrl: string | null; initials: string } | null;

/**
 * Filled by `ProfileAvatarProvider` in the root layout. Kept in its own module (no Supabase import),
 * so `AppTopNav` can read it anywhere; without a provider it shows the person icon.
 */
export const ProfileAvatarContext = createContext<ProfileAvatarValue>(null);
