import { useMutation, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Platform, type View } from 'react-native';

import { languagesEditHref, ROUTES, signInFromSettingsHref } from '@/constants/routes';
import { FALLBACK_APP_VERSION, SETTINGS_COPY, TOGGLE_LABELS } from '@/constants/settings';
import { clearUserDataOnLogout } from '@/features/delete-account/reset-device-stores';
import { languageValue } from '@/features/profile/profile';
import { accountKind, qualityLabel, versionLine, videoQualityValue } from '@/features/settings/settings';
import { logOut } from '@/features/settings/settings-actions';
import { useSettingsStore } from '@/features/settings/settings-store';
import { useSaveSetting } from '@/features/settings/use-save-setting';
import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady } from '@/lib/move-focus';
import { useAuthStore } from '@/store/auth';
import type { SettingKey, SettingsFocusTarget, ToggleSettingKey, VideoQuality } from '@/types/settings';

/**
 * The control last used to open another screen: focus returns to it on Back (as 6.1-M). Kept outside
 * the component because the browser's Back can draw the screen afresh.
 */
const lastUsed: { target: SettingsFocusTarget | null } = { target: null };

/**
 * Sets the row Settings focuses when it shows next (6.5-R), also when it is drawn afresh because
 * nothing was behind. `null` forgets it (after the account is deleted).
 */
export function returnToSettings(target: SettingsFocusTarget | null): void {
  lastUsed.target = target;
}

type SettingsDialog = 'quality' | 'logOut' | null;

function settingLabel(key: SettingKey): string {
  return key === 'videoQuality' ? SETTINGS_COPY.videoQuality : TOGGLE_LABELS[key];
}

/** Settings (6.2): values, instant saves with announcements, pickers, Log out and navigation. */
export function useSettings() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const session = useAuthStore((state) => state.session);
  const values = useSettingsStore((state) => state.values);
  const preferences = useProfilePreferences();
  const [dialog, setDialog] = useState<SettingsDialog>(null);
  const headingRef = useRef<unknown>(null);
  const targets = useRef(new Map<SettingsFocusTarget, unknown>());
  /** The rows that open a dialog: focus goes back to them when it closes (iOS / Android). */
  const qualityRowRef = useRef<View | null>(null);
  const logOutRowRef = useRef<View | null>(null);
  const dialogOpen = dialog !== null;

  const showToast = toast.show;
  const save = useSaveSetting({ onFailed: (key) => showToast(SETTINGS_COPY.saveFailed(settingLabel(key))) });

  const register = useCallback((target: SettingsFocusTarget, node: View | null) => {
    if (target === 'videoQuality') qualityRowRef.current = node;
    if (target === 'logOut') logOutRowRef.current = node;
    if (node) targets.current.set(target, node);
    else targets.current.delete(target);
  }, []);

  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.profile);
  }, [router]);

  // Focus: the heading on open; the row that opened a screen after coming back from it.
  useFocusEffect(
    useCallback(() => {
      const target = lastUsed.target;
      lastUsed.target = null;
      if (!target) return focusWhenReady(headingRef);
      return focusWhenReady({
        get current() {
          return targets.current.get(target) ?? null;
        },
      });
    }, []),
  );

  // Android Back with nothing behind (opened by a link) → Profile instead of leaving the app.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (router.canGoBack()) return false;
        router.replace(ROUTES.profile);
        return true;
      });
      return () => subscription.remove();
    }, [router]),
  );

  // Web: Escape goes back, unless a dialog is open (Escape closes that instead).
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined' || dialogOpen) return undefined;
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        back();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [back, dialogOpen]),
  );

  const openPage = (target: SettingsFocusTarget, href: Href) => {
    lastUsed.target = target;
    router.push(href);
  };

  const toggle = (key: ToggleSettingKey) => {
    const next = !useSettingsStore.getState().values[key];
    if (save(key, next)) toast.announce(SETTINGS_COPY.toggled(TOGGLE_LABELS[key], next));
  };

  const pickQuality = (quality: VideoQuality) => {
    setDialog(null);
    if (save('videoQuality', quality)) toast.announce(SETTINGS_COPY.qualityChanged(qualityLabel(quality)));
  };

  const logOutMutation = useMutation({
    mutationFn: logOut,
    onSuccess: async () => {
      // W5: the next person on this device starts clean: My List, likes, History, inbox, recent
      // searches and every cached query go with the session. Device settings stay (6.2-J).
      await clearUserDataOnLogout(queryClient);
      setDialog(null);
      router.replace(ROUTES.signIn);
    },
  });

  return {
    values,
    account: accountKind(session),
    videoQualityValue: videoQualityValue(values.videoQuality, values.dataSaver),
    contentLanguages: languageValue(preferences.data?.languages),
    version: versionLine(Constants.expoConfig?.version, FALLBACK_APP_VERSION),
    toast,
    dialog,
    headingRef,
    register,
    qualityRowRef,
    logOutRowRef,
    toggle,
    back,
    goHome: () => router.navigate(ROUTES.home),
    goProfile: () => router.navigate(ROUTES.profile),
    openQuality: () => setDialog('quality'),
    pickQuality,
    closeDialog: () => {
      if (logOutMutation.isPending) return;
      logOutMutation.reset();
      setDialog(null);
    },
    appLanguage: () => toast.show(SETTINGS_COPY.appLanguageSoon),
    openContentLanguages: () => openPage('contentLanguages', languagesEditHref),
    openLegal: () => openPage('legal', ROUTES.legal),
    openDeleteAccount: () => openPage('deleteAccount', ROUTES.deleteAccount),
    signIn: () => openPage('signIn', signInFromSettingsHref),
    openLogOut: () => {
      logOutMutation.reset();
      setDialog('logOut');
    },
    confirmLogOut: () => {
      if (!logOutMutation.isPending) logOutMutation.mutate();
    },
    loggingOut: logOutMutation.isPending,
    logOutError: logOutMutation.isError ? SETTINGS_COPY.logOutFailed : null,
  };
}

export type SettingsState = ReturnType<typeof useSettings>;
