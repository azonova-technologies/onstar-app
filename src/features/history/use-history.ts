import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

import { COLLECTION_QUERY_KEY } from '@/constants/genre';
import { HISTORY_COPY, HISTORY_TIMING } from '@/constants/history';
import { HOME_FEED_QUERY_KEY } from '@/constants/home';
import { ROUTES } from '@/constants/routes';
import { buildHistory, focusAfterRemove, historyKeyAction } from '@/features/history/history';
import { useHomeFeed } from '@/features/home/use-home-feed';
import { hideFromHistory, unhideFromHistory, useHistoryHidden } from '@/features/progress/watch-progress';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady } from '@/lib/move-focus';
import type { HistoryItem } from '@/types/history';

type Undo = { ids: readonly string[]; kind: 'remove' | 'clear'; id: number };

/** Where focus goes after the list changes: a row, or the empty state's heading. */
type FocusRequest = { kind: 'row'; id: string } | { kind: 'empty' } | null;

/**
 * History (5.2): one row per series from Home's merged Continue watching (the one progress source),
 * minus the series removed here. Remove (swipe, custom action, Delete, the web button), Clear, Undo,
 * one open swipe row at a time. `active` = the History segment is showing.
 */
export function useHistory(active: boolean) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const feed = useHomeFeed();
  const hidden = useHistoryHidden();
  const toast = useToast(HISTORY_TIMING.undoMs);

  const [now, setNow] = useState(() => new Date());
  const [openId, setOpenId] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRefs = useRef(new Map<string, unknown>());
  const emptyHeadingRef = useRef<unknown>(null);

  const { data } = feed;
  const items: HistoryItem[] = useMemo(
    () => (data ? buildHistory({ progress: data.continueWatching, hidden }) : []),
    [data, hidden],
  );

  const clearUndoTimer = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
  };

  /** Leaving the segment or the tab: close the open row and drop Undo (the removal stands, 5.2-I). */
  const reset = useCallback(() => {
    setOpenId(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
    setUndo(null);
  }, []);

  // Relative times stay current: fresh on focus / when shown, then every minute while shown.
  useFocusEffect(
    useCallback(() => {
      if (!active) return reset;
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), HISTORY_TIMING.clockTickMs);
      return () => {
        clearInterval(timer);
        reset();
      };
    }, [active, reset]),
  );

  // Android Back closes an open row first.
  useFocusEffect(
    useCallback(() => {
      if (!active || !openId) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setOpenId(null);
        return true;
      });
      return () => subscription.remove();
    }, [active, openId]),
  );

  // Web: Escape closes an open row wherever focus is.
  useEffect(() => {
    if (Platform.OS !== 'web' || !active || !openId || typeof document === 'undefined') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (historyKeyAction(event.key, true) === 'closeSwipe') {
        event.preventDefault();
        setOpenId(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, openId]);

  // Focus after Remove / Clear / Undo, once the new list is drawn (retried up to 0.5 s, 3.3-K).
  useEffect(() => {
    if (!focusRequest) return undefined;
    if (focusRequest.kind === 'empty') return focusWhenReady(emptyHeadingRef);
    const rows = rowRefs.current;
    const { id } = focusRequest;
    return focusWhenReady({
      get current() {
        return rows.get(id) ?? null;
      },
    });
  }, [focusRequest]);

  useEffect(() => clearUndoTimer, []);

  /** Home's rail and its See all page skip removed series: refresh them now. */
  const refreshFeeds = () => {
    void queryClient.invalidateQueries({ queryKey: HOME_FEED_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: [COLLECTION_QUERY_KEY] });
  };

  const startUndoTimer = () => {
    clearUndoTimer();
    undoTimer.current = setTimeout(() => setUndo(null), HISTORY_TIMING.undoMs);
  };

  /** Undo stays while it has focus or the pointer is on it; the 5 s start again when it leaves. */
  const holdUndo = (held: boolean) => {
    if (held) clearUndoTimer();
    else startUndoTimer();
  };

  const offerUndo = (ids: readonly string[], kind: Undo['kind']) => {
    setUndo((previous) => ({ ids, kind, id: (previous?.id ?? 0) + 1 }));
    startUndoTimer();
  };

  // Rows are memoised: their callbacks read the latest list through a ref, so they never change.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const actionsRef = useRef({ offerUndo, refreshFeeds, announce: toast.announce });
  useEffect(() => {
    actionsRef.current = { offerUndo, refreshFeeds, announce: toast.announce };
  });

  const remove = useCallback((seriesId: string) => {
    const list = itemsRef.current;
    if (!list.some((item) => item.series.id === seriesId)) return;
    const nextFocus = focusAfterRemove(list, seriesId);
    hideFromHistory([seriesId]);
    setOpenId(null);
    actionsRef.current.offerUndo([seriesId], 'remove');
    actionsRef.current.announce(HISTORY_COPY.removed);
    setFocusRequest(nextFocus ? { kind: 'row', id: nextFocus } : { kind: 'empty' });
    actionsRef.current.refreshFeeds();
  }, []);

  /** A row settled open or closed. Opening one closes the rest (one open at a time). */
  const setRowOpen = useCallback((seriesId: string, open: boolean) => {
    setOpenId((current) => (open ? seriesId : current === seriesId ? null : current));
  }, []);

  /** A drag started: any other open row closes. */
  const swipeStarted = useCallback((seriesId: string) => {
    setOpenId((current) => (current === seriesId ? current : null));
  }, []);

  const clear = () => {
    const ids = items.map((item) => item.series.id);
    if (ids.length === 0) return;
    hideFromHistory(ids);
    setOpenId(null);
    offerUndo(ids, 'clear');
    toast.announce(HISTORY_COPY.cleared);
    setFocusRequest({ kind: 'empty' });
    refreshFeeds();
  };

  const undoLast = () => {
    if (!undo) return;
    unhideFromHistory(undo.ids);
    clearUndoTimer();
    setUndo(null);
    toast.announce(HISTORY_COPY.restored);
    const first = undo.ids[0];
    if (first) setFocusRequest({ kind: 'row', id: first });
    refreshFeeds();
  };

  const closeSwipe = useCallback(() => setOpenId(null), []);

  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);
  const open = useCallback((item: HistoryItem) => {
    setOpenId(null);
    routerRef.current.push(item.target.href);
  }, []);

  const registerRow = useCallback((seriesId: string, node: unknown) => {
    if (node) rowRefs.current.set(seriesId, node);
    else rowRefs.current.delete(seriesId);
  }, []);

  return {
    isPending: feed.isPending,
    isError: feed.isError,
    refetch: feed.refetch,
    items,
    now,
    openId,
    setRowOpen,
    swipeStarted,
    closeSwipe,
    remove,
    clear,
    reset,
    undo: undo
      ? {
          id: undo.id,
          message: undo.kind === 'clear' ? HISTORY_COPY.cleared : HISTORY_COPY.removed,
          label: undo.kind === 'clear' ? HISTORY_COPY.undoClearLabel : HISTORY_COPY.undoRemoveLabel,
          run: undoLast,
          hold: holdUndo,
        }
      : null,
    open,
    goHome: () => router.navigate(ROUTES.home),
    toast,
    registerRow,
    emptyHeadingRef,
  };
}

export type HistoryState = ReturnType<typeof useHistory>;
