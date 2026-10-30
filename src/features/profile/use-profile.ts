import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useRef } from 'react';

import { ONSTAR_SHARE_PATH, PROFILE_COPY } from '@/constants/profile-screen';
import { ROUTES, signInFromProfileHref, tastePickerEditHref } from '@/constants/routes';
import { identityFor, languageValue } from '@/features/profile/profile';
import { useProfileDetails } from '@/hooks/use-profile-details';
import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady } from '@/lib/move-focus';
import { appLinkUrl, shareLink } from '@/lib/share-link';
import { useAuthStore } from '@/store/auth';
import type { ProfileFocusTarget, ProfileRow } from '@/types/profile';

/**
 * The control last used to open another screen: focus returns to it on Back (6.1-M). Kept outside
 * the component because the browser's Back can draw the screen afresh (as 5.3-T).
 */
const lastUsed: { target: ProfileFocusTarget | null } = { target: null };
/** A message another screen leaves for Profile to show when it comes back ("Profile saved", 6.3). */
const pending: { message: string | null } = { message: null };

/**
 * Called by a screen opened from Profile just before it goes back (or replaces itself with Profile
 * when nothing is behind it): focus lands on `target`, and `message` is shown and announced once.
 */
export function returnToProfile(target: ProfileFocusTarget, message?: string): void {
  lastUsed.target = target;
  pending.message = message ?? null;
}

/** Profile (6.1): who is signed in, the Language value, and what every control does. */
export function useProfile() {
  const router = useRouter();
  const session = useAuthStore((state) => state.session);
  const status = useAuthStore((state) => state.status);
  const details = useProfileDetails();
  const identity = identityFor(session, status, details.data);
  const preferences = useProfilePreferences();
  const language = languageValue(preferences.data?.languages);
  const toast = useToast();
  const targets = useRef(new Map<ProfileFocusTarget, unknown>());
  const isSharing = useRef(false);

  const register = useCallback((target: ProfileFocusTarget, node: unknown) => {
    if (node) targets.current.set(target, node);
    else targets.current.delete(target);
  }, []);

  const showToast = toast.show;
  useFocusEffect(
    useCallback(() => {
      const message = pending.message;
      pending.message = null;
      if (message) showToast(message);
    }, [showToast]),
  );

  useFocusEffect(
    useCallback(() => {
      const target = lastUsed.target;
      lastUsed.target = null;
      if (!target) return undefined;
      return focusWhenReady({
        get current() {
          return targets.current.get(target) ?? null;
        },
      });
    }, []),
  );

  const openPage = (target: ProfileFocusTarget, href: Href) => {
    lastUsed.target = target;
    router.push(href);
  };

  const shareOnStar = async () => {
    if (isSharing.current) return;
    isSharing.current = true;
    const url = appLinkUrl(ONSTAR_SHARE_PATH);
    try {
      const result = await shareLink({ title: PROFILE_COPY.shareTitle, message: PROFILE_COPY.shareMessage(url), url });
      if (result === 'copied') toast.show(PROFILE_COPY.linkCopied);
      if (result === 'failed') toast.show(PROFILE_COPY.shareFailed);
    } finally {
      isSharing.current = false;
    }
  };

  const openRow = (row: ProfileRow) => {
    // Production-only rows: a toast and no navigation (6.1 demo constraint).
    if (row.comingSoon) {
      toast.show(PROFILE_COPY.comingSoon(row.comingSoon));
      return;
    }
    if (row.id === 'language') openPage('language', tastePickerEditHref);
    else if (row.id === 'feedback') openPage('feedback', ROUTES.feedback);
    else if (row.id === 'share') void shareOnStar();
  };

  return {
    identity,
    language,
    toast,
    register,
    openRow,
    openSettings: () => openPage('settings', ROUTES.settings),
    openEdit: () => openPage('edit', ROUTES.editProfile),
    signIn: () => openPage('signIn', signInFromProfileHref),
    /** The bell pushes Notifications itself; this only remembers it for focus on Back. */
    rememberBell: () => {
      lastUsed.target = 'bell';
    },
    goHome: () => router.navigate(ROUTES.home),
  };
}
