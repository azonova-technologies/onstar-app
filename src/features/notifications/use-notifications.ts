import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, Platform } from 'react-native';

import { NOTIFICATIONS_COPY, NOTIFICATIONS_TIMING } from '@/constants/notifications';
import { ROUTES } from '@/constants/routes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useHomeFeed } from '@/features/home/use-home-feed';
import {
  buildNotificationList,
  deriveNotifications,
  notificationsKeyAction,
  unreadCount,
} from '@/features/notifications/notifications';
import {
  notificationsHydrated,
  onNotificationsHydrated,
  useNotificationsStore,
} from '@/features/notifications/notifications-store';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady } from '@/lib/move-focus';
import type { NotificationItem } from '@/types/notifications';

/** True once a persisted store has read its stored data (so nothing is worked out from the first-run sample). */
function useHydrated(hasHydrated: () => boolean, onHydrated: (callback: () => void) => () => void): boolean {
  return useSyncExternalStore(onHydrated, hasHydrated, hasHydrated);
}

const savesHydrated = () => useSavesStore.persist.hasHydrated();
const onSavesHydrated = (callback: () => void) => useSavesStore.persist.onFinishHydration(callback);

/**
 * The rows and the unread count (5.3-A). Reads the catalogue through Home's feed query and the
 * saves store (one source of truth, as 5.1-U / 5.2-A), works out what's new and stores it once
 * found. Shared by the screen and the bell.
 */
export function useNotificationFeed() {
  const feed = useHomeFeed();
  const savedIds = useSavesStore((state) => state.savedIds);
  const savedMeta = useSavesStore((state) => state.savedMeta);
  const items = useNotificationsStore((state) => state.items);
  const notificationsReady = useHydrated(notificationsHydrated, onNotificationsHydrated);
  const savesReady = useHydrated(savesHydrated, onSavesHydrated);
  const ready = notificationsReady && savesReady;
  const catalogue = feed.data?.catalogue;

  useEffect(() => {
    if (!ready || !catalogue) return;
    const found = deriveNotifications({ savedIds, savedMeta, catalogue, now: new Date() });
    if (found.length > 0) useNotificationsStore.getState().addFound(found);
  }, [ready, catalogue, savedIds, savedMeta]);

  const rows = useMemo(() => (catalogue ? buildNotificationList(items, catalogue) : []), [items, catalogue]);

  return {
    rows,
    unread: unreadCount(rows),
    isPending: feed.isPending,
    isError: feed.isError,
    refetch: feed.refetch,
  };
}

/**
 * The row last opened by a deep link: focus returns to it on Back (5.3-M). Kept outside the
 * component because the browser's Back can draw the screen afresh on web.
 */
const lastOpened: { rowId: string | null } = { rowId: null };

/** Where focus goes when the screen shows: the heading, or the row a deep link left from. */
type FocusRequest = { kind: 'heading'; id: number } | { kind: 'row'; rowId: string; id: number } | null;

/**
 * Notifications screen (5.3): the rows, a minute clock, read on tap, Mark all read, deep links,
 * Back (with a Profile fallback), Android Back and Escape on web.
 */
export function useNotifications() {
  const router = useRouter();
  const feed = useNotificationFeed();
  const toast = useToast();
  const [now, setNow] = useState(() => new Date());
  const [focusRequest, setFocusRequest] = useState<FocusRequest>(null);
  const headingRef = useRef<unknown>(null);
  /** The empty state's heading takes focus instead when there's nothing to show (5.3-N). */
  const emptyHeadingRef = useRef<unknown>(null);
  const showsEmpty = useRef(false);
  const isEmpty = !feed.isPending && !feed.isError && feed.rows.length === 0;
  // Declared before the focus effect, so it's current when that runs.
  useEffect(() => {
    showsEmpty.current = isEmpty;
  }, [isEmpty]);
  const rowRefs = useRef(new Map<string, unknown>());

  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.profile);
  }, [router]);

  // Times stay current; focus lands on the heading (first open) or the row a deep link left from.
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), NOTIFICATIONS_TIMING.clockTickMs);
      const rowId = lastOpened.rowId;
      lastOpened.rowId = null;
      setFocusRequest((previous) => {
        const id = (previous?.id ?? 0) + 1;
        return rowId ? { kind: 'row', rowId, id } : { kind: 'heading', id };
      });
      return () => clearInterval(timer);
    }, []),
  );

  // Android Back: opened by a deep link with nothing behind it → Profile instead of leaving the app.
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

  // Web: Escape goes back, wherever focus is on this screen.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
      const onKey = (event: KeyboardEvent) => {
        if (notificationsKeyAction(event.key) !== 'back') return;
        event.preventDefault();
        back();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [back]),
  );

  // Waits for the rows (or the empty state) to be drawn, so the right heading / row gets focus.
  const loaded = !feed.isPending;
  useEffect(() => {
    if (!focusRequest || !loaded) return undefined;
    if (focusRequest.kind === 'heading') return focusWhenReady(showsEmpty.current ? emptyHeadingRef : headingRef);
    const rows = rowRefs.current;
    const { rowId } = focusRequest;
    return focusWhenReady({
      get current() {
        return rows.get(rowId) ?? null;
      },
    });
  }, [focusRequest, loaded]);

  const showToast = toast.show;
  const open = useCallback(
    (item: NotificationItem) => {
      useNotificationsStore.getState().markRead(item.notification.id);
      const { target } = item;
      if (target.kind === 'toast') {
        showToast(target.message);
        return;
      }
      if (target.markSeen) {
        useSavesStore.getState().markSeen(target.markSeen.seriesId, target.markSeen.releasedEpisodeCount);
      }
      lastOpened.rowId = item.notification.id;
      router.push(target.href);
    },
    [router, showToast],
  );

  const markAllRead = () => {
    if (feed.unread === 0) return;
    useNotificationsStore.getState().markAllRead();
    toast.announce(NOTIFICATIONS_COPY.allRead);
    // The button is now disabled, which drops focus on web: the heading takes it.
    setFocusRequest((previous) => ({ kind: 'heading', id: (previous?.id ?? 0) + 1 }));
  };

  const registerRow = useCallback((rowId: string, node: unknown) => {
    if (node) rowRefs.current.set(rowId, node);
    else rowRefs.current.delete(rowId);
  }, []);

  return {
    ...feed,
    now,
    open,
    markAllRead,
    back,
    goHome: () => router.navigate(ROUTES.home),
    goProfile: () => router.navigate(ROUTES.profile),
    toast,
    headingRef,
    emptyHeadingRef,
    registerRow,
  };
}

export type NotificationsState = ReturnType<typeof useNotifications>;
