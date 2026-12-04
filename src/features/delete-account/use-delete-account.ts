import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Platform, type TextInput, type View } from 'react-native';

import { DELETE_ACCOUNT_COPY } from '@/constants/delete-account';
import { ROUTES, signInFromDeleteAccountHref } from '@/constants/routes';
import { clearAccountData } from '@/features/delete-account/clear-account-data';
import { deleteAccountAccess, deleteFailureMessage, isConfirmed } from '@/features/delete-account/delete-account';
import { DeleteAccountError, requestAccountDeletion } from '@/features/delete-account/delete-account-actions';
import { returnToSettings } from '@/features/settings/use-settings';
import { showOnSignIn } from '@/features/sign-in/sign-in-notice';
import { focusWhenReady, moveFocus } from '@/lib/move-focus';
import { useAuthStore } from '@/store/auth';
import type { DeleteAccountAccess } from '@/types/delete-account';

/** Sign in from this screen: focus returns to the control that opened it on Back (as 6.1-M). */
const lastUsed: { target: 'signIn' | 'signInAgain' | null } = { target: null };

/** Delete account (6.5): the confirm field, the deletion, leaving and focus. */
export function useDeleteAccount() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useAuthStore((state) => state.session);
  const status = useAuthStore((state) => state.status);
  const [value, setValue] = useState('');
  const [attempted, setAttempted] = useState(false);
  /** Set once the server said ok: the form keeps its "Deleting…" look until Sign in replaces it. */
  const [finished, setFinished] = useState(false);
  const headingRef = useRef<unknown>(null);
  const inputRef = useRef<TextInput | null>(null);
  const buttonRef = useRef<View | null>(null);
  const signInRef = useRef<View | null>(null);
  const signInAgainRef = useRef<View | null>(null);

  const liveAccess = deleteAccountAccess(status, session);
  // Signing out after the deletion must not flash the guest card.
  const access: DeleteAccountAccess = finished ? 'hasAccount' : liveAccess;
  const confirmed = isConfirmed(value);

  /**
   * Set the moment a deletion starts: the mutation's pending state only reaches the screen on the
   * next render, so a quick second press, Back or Cancel in between must still be ignored (as Sign
   * in's isStartingRef).
   */
  const busy = useRef(false);

  const deletion = useMutation({
    // Never wait for the connection: TanStack Query would otherwise pause the mutation while the
    // browser is offline (spinner for ever) and run it by itself once back online, deleting the
    // account without a fresh press. Our own check shows the offline message instead (6.5 §6).
    networkMode: 'always',
    mutationFn: async () => {
      const outcome = await requestAccountDeletion();
      setFinished(true);
      // The account is gone whatever happens here: never turn this into an error.
      await clearAccountData(queryClient).catch(() => undefined);
      return outcome;
    },
    onSuccess: ({ appleAccessRemains }) => {
      // A fresh start: nothing to go back to (6.5-L).
      showOnSignIn(appleAccessRemains ? DELETE_ACCOUNT_COPY.deletedAppleRemains : DELETE_ACCOUNT_COPY.deleted);
      if (router.canDismiss()) router.dismissAll();
      router.replace(ROUTES.signIn);
    },
    onError: () => {
      busy.current = false;
    },
  });
  const deleting = deletion.isPending || finished;

  /** Cancel, ‹ Back, Android Back, Escape and the Settings crumb: at once, no dialog (6.5-F). */
  const leave = useCallback(() => {
    if (deleting || busy.current) return;
    returnToSettings('deleteAccount');
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.settings);
  }, [deleting, router]);

  const goTo = useCallback(
    (href: typeof ROUTES.home | typeof ROUTES.profile) => {
      if (!deleting && !busy.current) router.navigate(href);
    },
    [deleting, router],
  );

  // Focus: the title on open; the Sign in control after coming back from Sign in.
  useFocusEffect(
    useCallback(() => {
      const target = lastUsed.target;
      lastUsed.target = null;
      if (target === 'signIn') return focusWhenReady(signInRef);
      if (target === 'signInAgain') return focusWhenReady(signInAgainRef);
      return focusWhenReady(headingRef);
    }, []),
  );

  // Android Back: the same as Cancel; ignored while deleting.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        leave();
        return true;
      });
      return () => subscription.remove();
    }, [leave]),
  );

  // Web: Escape leaves; ignored while deleting. Capture phase on keyup, as 6.3-V (the text field
  // stops key events bubbling).
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        leave();
      };
      document.addEventListener('keyup', onKey, true);
      return () => document.removeEventListener('keyup', onKey, true);
    }, [leave]),
  );

  /** "Delete my account" or Enter in the field (6.5-C, D). Early: the hint, and focus on the field. */
  const submit = () => {
    if (deleting || busy.current || access !== 'hasAccount') return;
    if (!confirmed) {
      setAttempted(true);
      moveFocus(inputRef.current);
      return;
    }
    busy.current = true;
    deletion.mutate();
  };

  const setSignInNode = useCallback((node: View | null) => {
    signInRef.current = node;
  }, []);
  const setSignInAgainNode = useCallback((node: View | null) => {
    signInAgainRef.current = node;
  }, []);

  const reported =
    deletion.error instanceof DeleteAccountError ? deletion.error.failure : deletion.isError ? 'failed' : null;
  // A guest can't sign back in to the same account: offering Sign in would lead to a different one.
  const failure = reported === 'expired' && session?.user.is_anonymous ? 'failed' : reported;

  const openSignIn = (target: 'signIn' | 'signInAgain') => {
    if (deleting || busy.current) return;
    lastUsed.target = target;
    router.push(signInFromDeleteAccountHref);
  };

  return {
    access,
    value,
    confirmed,
    confirmError: attempted && !confirmed ? DELETE_ACCOUNT_COPY.confirmError : null,
    deleting,
    deleteError: failure ? deleteFailureMessage(failure) : null,
    expired: failure === 'expired',
    headingRef,
    inputRef,
    buttonRef,
    setSignInNode,
    setSignInAgainNode,
    setValue: (next: string) => {
      if (deleting || busy.current) return;
      // Editing again hides the last error (6.5-K).
      deletion.reset();
      setValue(next);
    },
    submit,
    cancel: leave,
    back: leave,
    goHome: () => goTo(ROUTES.home),
    goProfile: () => goTo(ROUTES.profile),
    goSettings: leave,
    signIn: () => openSignIn('signIn'),
    signInAgain: () => openSignIn('signInAgain'),
  };
}

export type DeleteAccountState = ReturnType<typeof useDeleteAccount>;
