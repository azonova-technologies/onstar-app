import type { ReactNode } from 'react';

import { identityFor } from '@/features/profile/profile';
import { ProfileAvatarContext } from '@/features/profile/profile-avatar-context';
import { useProfileDetails } from '@/hooks/use-profile-details';
import { useAuthStore } from '@/store/auth';

/**
 * Gives the top-bar avatar the same photo / initials as Profile, from the same query (6.3-P):
 * a save in Edit profile updates both at once.
 */
export function ProfileAvatarProvider({ children }: { children: ReactNode }) {
  const session = useAuthStore((state) => state.session);
  const status = useAuthStore((state) => state.status);
  const details = useProfileDetails();
  const identity = identityFor(session, status, details.data);
  const value = identity.kind === 'signedIn' ? { photoUrl: identity.photoUrl, initials: identity.initials } : null;
  return <ProfileAvatarContext.Provider value={value}>{children}</ProfileAvatarContext.Provider>;
}
