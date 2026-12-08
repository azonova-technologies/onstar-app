import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Linking, Platform, type View } from 'react-native';

import { EDIT_PROFILE_COPY } from '@/constants/edit-profile';
import { ROUTES, signInFromEditProfileHref } from '@/constants/routes';
import {
  baselineFor,
  changedColumns,
  draftFor,
  fieldErrors,
  isDirty,
  isUntouched,
  isValid,
  previewPhotoUrl,
} from '@/features/edit-profile/edit-profile';
import { pickPhoto } from '@/features/edit-profile/pick-photo';
import { profileDetailsQueryKey, saveProfileDetails } from '@/features/edit-profile/profile-details-actions';
import { initialsFor } from '@/features/profile/profile';
import { returnToProfile } from '@/features/profile/use-profile';
import { useProfileDetails } from '@/hooks/use-profile-details';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady } from '@/lib/move-focus';
import { useAuthStore } from '@/store/auth';
import type {
  EditProfileBaseline,
  EditProfileDraft,
  PhotoSource,
  PickPhotoResult,
  ProfileDetails,
} from '@/types/edit-profile';

/** Sign in from the guest card: focus returns to it on Back (as 6.1-M). */
const lastUsed: { signIn: boolean } = { signIn: false };

type Dialog = 'photo' | 'discard' | null;
type Field = 'name' | 'email';
/** A problem with picking a photo, shown under the circle (6.3-M). */
type PhotoNotice = { message: string; openSettings: boolean } | null;

/** Who may edit (6.3-G): signed-in Google users. Guests and no session get the Sign in card. */
export type EditProfileAccess = 'restoring' | 'guest' | 'signedIn';

/** Edit profile (6.3): the form, validation, photo, Save, discard and navigation. */
export function useEditProfile() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const session = useAuthStore((state) => state.session);
  const status = useAuthStore((state) => state.status);
  const access: EditProfileAccess =
    status === 'restoring' ? 'restoring' : session && !session.user.is_anonymous ? 'signedIn' : 'guest';
  const userId = access === 'signedIn' ? (session?.user.id ?? null) : null;
  const details = useProfileDetails();

  // The form starts from the first values read (cached ones when Profile read them already). A
  // fresher read replaces them only while the user hasn't touched anything, so a background
  // refetch never moves their edits.
  const [form, setForm] = useState<{
    source: ProfileDetails;
    baseline: EditProfileBaseline;
    draft: EditProfileDraft;
  } | null>(null);
  if (details.data && details.data !== form?.source && (form === null || isUntouched(form.baseline, form.draft))) {
    const baseline = baselineFor(details.data, session);
    setForm({ source: details.data, baseline, draft: draftFor(baseline) });
  }

  const [touched, setTouched] = useState<Record<Field, boolean>>({ name: false, email: false });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [photoNotice, setPhotoNotice] = useState<PhotoNotice>(null);
  const [picking, setPicking] = useState(false);
  const headingRef = useRef<unknown>(null);
  const signInRef = useRef<View | null>(null);
  const changePhotoRef = useRef<View | null>(null);
  const saveRef = useRef<View | null>(null);
  /** After a save, leaving must not ask "Discard changes?". */
  const leaving = useRef(false);
  /** Where Discard goes: back to Profile, or Home from the breadcrumb. */
  const destination = useRef<'back' | 'home'>('back');

  const draft = form?.draft ?? null;
  const baseline = form?.baseline ?? null;
  const dirty = baseline && draft ? isDirty(baseline, draft) : false;
  // WHY: an untouched Google prefill is "dirty" for Save, but leaving must not ask to discard what the user never typed.
  const hasEdits = baseline && draft ? !isUntouched(baseline, draft) : false;
  const valid = draft ? isValid(draft) : false;

  const save = useMutation({
    mutationFn: () => {
      if (!userId || !baseline || !draft) throw new Error('Nothing to save.');
      return saveProfileDetails({
        userId,
        patch: changedColumns(baseline, draft),
        photo: draft.photo,
        storedAvatarUrl: baseline.storedAvatarUrl,
      });
    },
    onSuccess: (saved) => {
      if (userId) queryClient.setQueryData(profileDetailsQueryKey(userId), saved);
      leaving.current = true;
      returnToProfile('edit', EDIT_PROFILE_COPY.saved);
      if (router.canGoBack()) router.back();
      else router.replace(ROUTES.profile);
    },
  });

  const canSave = access === 'signedIn' && dirty && valid && !save.isPending && !picking;
  const errors = draft ? fieldErrors(draft) : { name: null, email: null };

  /** Leaves to Profile, with focus on its Edit button (6.1-M), or to Home from the breadcrumb. */
  const leave = useCallback(() => {
    leaving.current = true;
    if (destination.current === 'home') {
      router.navigate(ROUTES.home);
      return;
    }
    returnToProfile(access === 'signedIn' ? 'edit' : 'signIn');
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.profile);
  }, [access, router]);

  /** ‹ Back, Android Back, Escape and the breadcrumb: ask first when something changed (6.3 brief). */
  const go = useCallback(
    (to: 'back' | 'home') => {
      if (save.isPending) return;
      destination.current = to;
      if (hasEdits && !leaving.current) {
        setDialog('discard');
        return;
      }
      leave();
    },
    [hasEdits, leave, save.isPending],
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

  // Android Back: the same as ‹ (a dialog's own Back closes the dialog first).
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => subscription.remove();
    }, [back]),
  );

  // Web: Escape goes back (asking first when needed), unless a dialog is open (it closes that).
  const dialogOpen = dialog !== null;
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined' || dialogOpen) return undefined;
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        back();
      };
      // Capture phase: react-native-web's TextInput stops key events from bubbling, so a listener
      // on the way up never hears Escape typed in Name or Email.
      // keyup, not keydown: the dialog (react-native-web's Modal) closes on Escape's keyup, so opening
      // "Discard changes?" on keydown let the same key press close it again at once.
      document.addEventListener('keyup', onKey, true);
      return () => document.removeEventListener('keyup', onKey, true);
    }, [back, dialogOpen]),
  );

  const resetSave = save.reset;
  const update = (change: Partial<EditProfileDraft>) => {
    // Editing again hides the last save error.
    resetSave();
    setForm((current) => (current ? { ...current, draft: { ...current.draft, ...change } } : current));
  };

  const submit = () => {
    setTouched({ name: true, email: true });
    if (canSave) save.mutate();
  };

  const handlePick = (result: PickPhotoResult) => {
    if (result.kind === 'picked') {
      setPhotoNotice(null);
      update({ photo: { kind: 'new', photo: result.photo } });
      toast.announce(EDIT_PROFILE_COPY.photoChanged);
    } else if (result.kind === 'denied') {
      const message = result.source === 'camera' ? EDIT_PROFILE_COPY.cameraDenied : EDIT_PROFILE_COPY.photoDenied;
      setPhotoNotice({ message, openSettings: Platform.OS !== 'web' && !result.canAskAgain });
      toast.announce(message);
    } else if (result.kind === 'unusable') {
      setPhotoNotice({ message: EDIT_PROFILE_COPY.photoUnusable, openSettings: false });
      toast.announce(EDIT_PROFILE_COPY.photoUnusable);
    }
  };

  const choosePhoto = async (source: PhotoSource) => {
    setDialog(null);
    if (picking) return;
    // Phones: lock Save and Change photo until the picker answers. The web's file dialog may never
    // report a cancel, so nothing is locked there and a picked file simply arrives later.
    const lock = Platform.OS !== 'web';
    if (lock) setPicking(true);
    try {
      handlePick(await pickPhoto(source));
    } catch {
      handlePick({ kind: 'unusable' });
    } finally {
      if (lock) setPicking(false);
    }
  };

  const photoUrl = baseline && draft ? previewPhotoUrl(baseline, draft) : null;

  return {
    access,
    loading: access === 'signedIn' && form === null && !details.isError,
    loadFailed: access === 'signedIn' && form === null && details.isError,
    retry: () => void details.refetch(),
    draft,
    errors: {
      name: touched.name ? errors.name : null,
      email: touched.email ? errors.email : null,
    },
    photoUrl,
    initials: initialsFor(draft?.name.trim() || session?.user.email || ''),
    canRemovePhoto: photoUrl !== null,
    photoNotice,
    picking,
    dirty: hasEdits,
    canSave,
    saving: save.isPending,
    saveError: save.isError ? EDIT_PROFILE_COPY.saveFailed : null,
    toast,
    dialog,
    headingRef,
    signInRef,
    changePhotoRef,
    saveRef,
    setName: (name: string) => update({ name }),
    setEmail: (email: string) => update({ email }),
    blur: (field: Field) => setTouched((current) => ({ ...current, [field]: true })),
    submit,
    back,
    goHome: () => go('home'),
    goProfile: back,
    /** Phones: Take photo / Choose from library / Remove photo. Web: the file dialog at once (6.3-J). */
    changePhoto: () => {
      if (Platform.OS === 'web') void choosePhoto('library');
      else setDialog('photo');
    },
    takePhoto: () => void choosePhoto('camera'),
    chooseFromLibrary: () => void choosePhoto('library'),
    removePhoto: () => {
      setDialog(null);
      setPhotoNotice(null);
      update({ photo: { kind: 'remove' } });
      toast.announce(EDIT_PROFILE_COPY.photoRemoved);
    },
    openSettings: () => void Linking.openSettings(),
    mobileSoon: () => toast.show(EDIT_PROFILE_COPY.mobileSoon),
    closeDialog: () => setDialog(null),
    discard: () => {
      setDialog(null);
      leave();
    },
    signIn: () => {
      lastUsed.signIn = true;
      router.push(signInFromEditProfileHref);
    },
  };
}

export type EditProfileState = ReturnType<typeof useEditProfile>;
