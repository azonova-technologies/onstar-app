import { useMutation } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Platform, type TextInput, type View } from 'react-native';

import { FEEDBACK_COPY } from '@/constants/feedback';
import { ROUTES, signInFromFeedbackHref } from '@/constants/routes';
import { FALLBACK_APP_VERSION } from '@/constants/settings';
import {
  EMPTY_FEEDBACK,
  contactEmailFor,
  deviceFor,
  feedbackErrors,
  feedbackRow,
  isDirty,
  isValid,
  messageLength,
  newFeedbackId,
  sendFailureMessage,
} from '@/features/feedback/feedback';
import { FeedbackSendError, sendFeedback } from '@/features/feedback/feedback-actions';
import { returnToProfile } from '@/features/profile/use-profile';
import { useProfileDetails } from '@/hooks/use-profile-details';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady, moveFocus } from '@/lib/move-focus';
import { useAuthStore } from '@/store/auth';
import type { FeedbackAccess, FeedbackCategory, FeedbackDraft } from '@/types/feedback';

/** Sign in from the guest card: focus returns to it on Back (as 6.1-M). */
const lastUsed: { signIn: boolean } = { signIn: false };

type Field = 'category' | 'message';

/** App version (same source as Settings' "Version", 6.2-L), platform, OS version and language (6.4-G). */
function currentDevice() {
  const constants = Platform.constants as { Release?: unknown } | undefined;
  return deviceFor({
    os: Platform.OS,
    version: Platform.Version,
    androidRelease: constants?.Release,
    appVersion: Constants.expoConfig?.version || FALLBACK_APP_VERSION,
  });
}

/** Feedback (6.4): the form, validation, sending, discard and navigation. */
export function useFeedback() {
  const router = useRouter();
  const toast = useToast();
  const session = useAuthStore((state) => state.session);
  const status = useAuthStore((state) => state.status);
  const access: FeedbackAccess =
    status === 'restoring' ? 'restoring' : session && !session.user.is_anonymous ? 'signedIn' : 'guest';
  const details = useProfileDetails();
  // The checkbox waits for the profile read (usually cached from Profile); a failed read falls back
  // to the Google email (6.4 Q4).
  const detailsSettled = details.isSuccess || details.isError;
  const contactEmail = access === 'signedIn' && detailsSettled ? contactEmailFor(session, details.data) : null;

  const [draft, setDraft] = useState<FeedbackDraft>(EMPTY_FEEDBACK);
  const [touched, setTouched] = useState<Record<Field, boolean>>({ category: false, message: false });
  const [dialog, setDialog] = useState<'discard' | null>(null);
  const headingRef = useRef<unknown>(null);
  const signInRef = useRef<View | null>(null);
  const firstTopicRef = useRef<View | null>(null);
  const messageRef = useRef<TextInput | null>(null);
  const sendRef = useRef<View | null>(null);
  /** The row id, kept across retries of the same message and renewed by any edit (6.4 Q6). */
  const rowId = useRef<string | null>(null);
  /** After sending, leaving must not ask "Discard feedback?". */
  const leaving = useRef(false);
  /** Where Discard goes: back to Profile, or Home from the breadcrumb. */
  const destination = useRef<'back' | 'home'>('back');

  const dirty = isDirty(draft);
  const valid = isValid(draft);
  const errors = feedbackErrors(draft);

  const send = useMutation({
    // Never wait for the connection: TanStack Query would otherwise pause the send while the browser
    // is offline ("Sending…" for ever) and send it by itself later. Our own check shows "You're
    // offline" instead (found in 6.5 §6).
    networkMode: 'always',
    mutationFn: async () => {
      if (access !== 'signedIn') throw new FeedbackSendError('failed');
      rowId.current ??= newFeedbackId();
      await sendFeedback(feedbackRow({ id: rowId.current, draft, contactEmail, device: currentDevice() }));
    },
    onSuccess: () => {
      leaving.current = true;
      rowId.current = null;
      returnToProfile('feedback', FEEDBACK_COPY.thanks);
      if (router.canGoBack()) router.back();
      else router.replace(ROUTES.profile);
    },
  });

  const ready = access === 'signedIn' && valid;

  /** Leaves to Profile, with focus on its Feedback row (6.4-M), or to Home from the breadcrumb. */
  const leave = useCallback(() => {
    leaving.current = true;
    if (destination.current === 'home') {
      router.navigate(ROUTES.home);
      return;
    }
    returnToProfile('feedback');
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.profile);
  }, [router]);

  /** ‹ Back, Android Back, Escape and the breadcrumb: ask first when something was entered (6.4-M). */
  const go = useCallback(
    (to: 'back' | 'home') => {
      if (send.isPending) return;
      destination.current = to;
      if (dirty && !leaving.current) {
        setDialog('discard');
        return;
      }
      leave();
    },
    [dirty, leave, send.isPending],
  );
  const back = useCallback(() => go('back'), [go]);

  // Focus: the heading on open; Sign in after coming back from it.
  useFocusEffect(
    useCallback(() => {
      if (lastUsed.signIn) {
        lastUsed.signIn = false;
        return focusWhenReady(signInRef);
      }
      return focusWhenReady(headingRef);
    }, []),
  );

  // Android Back: the same as ‹ (the dialog's own Back closes the dialog first).
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => subscription.remove();
    }, [back]),
  );

  // Web: Escape goes back (asking first when needed), unless the dialog is open (it closes that).
  // Capture phase on keyup, as 6.3-V: the text field stops key events bubbling, and the dialog
  // closes on Escape's keyup.
  const dialogOpen = dialog !== null;
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined' || dialogOpen) return undefined;
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        back();
      };
      document.addEventListener('keyup', onKey, true);
      return () => document.removeEventListener('keyup', onKey, true);
    }, [back, dialogOpen]),
  );

  const resetSend = send.reset;
  const update = (change: Partial<FeedbackDraft>) => {
    // Editing again hides the last send error, and makes this a new message.
    resetSend();
    rowId.current = null;
    setDraft((current) => ({ ...current, ...change }));
  };

  /** Give Feedback: sends when ready; otherwise shows every problem and moves to the first one (6.4-E, R). */
  const submit = () => {
    if (send.isPending) return;
    setTouched({ category: true, message: true });
    if (ready) {
      send.mutate();
      return;
    }
    if (errors.category) moveFocus(firstTopicRef.current);
    else if (errors.message) moveFocus(messageRef.current);
  };

  const failure = send.error instanceof FeedbackSendError ? send.error.failure : send.isError ? 'failed' : null;

  return {
    access,
    draft,
    errors: {
      category: touched.category ? errors.category : null,
      message: touched.message ? errors.message : null,
    },
    count: messageLength(draft.message),
    contactEmail,
    ready,
    sending: send.isPending,
    sendError: failure ? sendFailureMessage(failure) : null,
    dirty,
    toast,
    dialog,
    headingRef,
    signInRef,
    firstTopicRef,
    messageRef,
    sendRef,
    selectCategory: (category: FeedbackCategory) => {
      update({ category });
      setTouched((current) => ({ ...current, category: true }));
    },
    setMessage: (message: string) => update({ message }),
    blurMessage: () => setTouched((current) => ({ ...current, message: true })),
    toggleContact: () => update({ contactOk: !draft.contactOk }),
    submit,
    back,
    goHome: () => go('home'),
    goProfile: back,
    closeDialog: () => setDialog(null),
    discard: () => {
      setDialog(null);
      leave();
    },
    signIn: () => {
      lastUsed.signIn = true;
      router.push(signInFromFeedbackHref);
    },
  };
}

export type FeedbackState = ReturnType<typeof useFeedback>;
