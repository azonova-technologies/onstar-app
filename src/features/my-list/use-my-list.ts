import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

import { MY_LIST_COPY, MY_LIST_TIMING } from '@/constants/my-list';
import { ROUTES } from '@/constants/routes';
import { useSavesStore } from '@/features/for-you/use-series-saves';
import { useHomeFeed } from '@/features/home/use-home-feed';
import {
  buildMyList,
  focusAfterRemoval,
  isAllSelected,
  myListKeyAction,
  pruneSelection,
  selectedInOrder,
  toggleSelectAll,
  toggleSelection,
  type Selection,
} from '@/features/my-list/my-list';
import { useToast } from '@/hooks/use-toast';
import { focusWhenReady } from '@/lib/move-focus';
import type { MyListItem } from '@/types/my-list';

type Undo = { entries: ReturnType<ReturnType<typeof useSavesStore.getState>['removeMany']>; count: number; id: number };

/** Where focus goes after the grid changes: a card, or the empty state's heading. */
type FocusRequest = { kind: 'card'; id: string } | { kind: 'empty' } | null;

const NO_SELECTION: Selection = [];

/**
 * My List (5.1): the saved series with their status, Edit / select / Remove / Undo, and the tap
 * that resumes. Saves come from the shared saves store (live); progress from Home's feed, which
 * already merges this device's watch progress and is refreshed when the Player saves.
 */
export function useMyList() {
  const router = useRouter();
  const feed = useHomeFeed();
  const savedIds = useSavesStore((state) => state.savedIds);
  const savedMeta = useSavesStore((state) => state.savedMeta);
  const toast = useToast(MY_LIST_TIMING.undoMs);

  const [editingWanted, setEditingWanted] = useState(false);
  const [rawSelection, setSelection] = useState<Selection>(NO_SELECTION);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRefs = useRef(new Map<string, unknown>());
  const emptyHeadingRef = useRef<unknown>(null);

  const { data, refetch } = feed;
  const items: MyListItem[] = useMemo(
    () =>
      data
        ? buildMyList({ savedIds, savedMeta, catalogue: data.catalogue, progress: data.continueWatching })
        : [],
    [data, savedIds, savedMeta],
  );

  // Edit mode needs something to edit: removing the last series leaves it (5.1-I).
  const editing = editingWanted && items.length > 0;
  const selection = editing ? pruneSelection(rawSelection, items) : NO_SELECTION;

  const stopEditing = useCallback(() => {
    setEditingWanted(false);
    setSelection(NO_SELECTION);
  }, []);

  // Coming back to the tab: fresh progress (saves are live already). Leaving it ends Edit mode.
  // `refetch` is read through a ref so a new function identity never re-runs this (which would end Edit).
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  }, [refetch]);
  useFocusEffect(
    useCallback(() => {
      refetchRef.current();
      return stopEditing;
    }, [stopEditing]),
  );

  // Android Back leaves Edit mode instead of the screen.
  useFocusEffect(
    useCallback(() => {
      if (!editing) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        stopEditing();
        return true;
      });
      return () => subscription.remove();
    }, [editing, stopEditing]),
  );

  // Web: Escape leaves Edit mode.
  useEffect(() => {
    if (Platform.OS !== 'web' || !editing || typeof document === 'undefined') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (myListKeyAction(event.key, editing) === 'exitEdit') {
        event.preventDefault();
        stopEditing();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [editing, stopEditing]);

  // Focus after Remove / Undo, once the new grid is drawn.
  useEffect(() => {
    if (!focusRequest) return undefined;
    if (focusRequest.kind === 'empty') return focusWhenReady(emptyHeadingRef);
    const cards = cardRefs.current;
    const { id } = focusRequest;
    // The card may only be drawn after Undo puts it back: retry for up to 0.5 s (3.3-K).
    return focusWhenReady({
      get current() {
        return cards.get(id) ?? null;
      },
    });
  }, [focusRequest]);

  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    [],
  );

  const startEditing = () => {
    setSelection(NO_SELECTION);
    setEditingWanted(true);
  };

  const toggleItem = (seriesId: string) => setSelection(toggleSelection(selection, seriesId));
  const toggleAll = () => setSelection(toggleSelectAll(selection, items));

  const startUndoTimer = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), MY_LIST_TIMING.undoMs);
  };

  /** Undo stays while it has focus or the pointer is on it; the 5 s start again when it leaves. */
  const holdUndo = (held: boolean) => {
    if (held) {
      if (undoTimer.current) clearTimeout(undoTimer.current);
      undoTimer.current = null;
    } else {
      startUndoTimer();
    }
  };

  const removeSelected = () => {
    const ids = selectedInOrder(selection, items);
    if (ids.length === 0) return;
    const nextFocus = focusAfterRemoval(items, ids);
    const entries = useSavesStore.getState().removeMany(ids);
    setSelection(NO_SELECTION);
    setUndo((previous) => ({ entries, count: ids.length, id: (previous?.id ?? 0) + 1 }));
    startUndoTimer();
    toast.announce(MY_LIST_COPY.removed(ids.length));
    setFocusRequest(nextFocus ? { kind: 'card', id: nextFocus } : { kind: 'empty' });
  };

  const undoRemove = () => {
    if (!undo) return;
    useSavesStore.getState().restore(undo.entries);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo(null);
    toast.announce(MY_LIST_COPY.restored(undo.count));
    const first = Object.keys(undo.entries)[0];
    if (first) setFocusRequest({ kind: 'card', id: first });
  };

  const open = (item: MyListItem) => {
    // The viewer now knows about every released episode (5.1-D).
    if (item.status.kind === 'newEpisodes') {
      useSavesStore.getState().markSeen(item.series.id, item.series.releasedEpisodeCount);
    }
    router.push(item.target.href);
  };

  const registerCard = useCallback((seriesId: string, node: unknown) => {
    if (node) cardRefs.current.set(seriesId, node);
    else cardRefs.current.delete(seriesId);
  }, []);

  return {
    isPending: feed.isPending,
    isError: feed.isError,
    refetch,
    items,
    editing,
    selection,
    allSelected: isAllSelected(selection, items),
    startEditing,
    stopEditing,
    toggleItem,
    toggleAll,
    removeSelected,
    undo: undo ? { count: undo.count, id: undo.id, run: undoRemove, hold: holdUndo } : null,
    open,
    goHome: () => router.navigate(ROUTES.home),
    toast,
    registerCard,
    emptyHeadingRef,
  };
}

export type MyListState = ReturnType<typeof useMyList>;
