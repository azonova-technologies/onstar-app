import { useEffect, useRef, useState } from 'react';

import { appShowsCaption, videoPillLabel, type SeriesStatus } from '../../lib/format';
import {
  accessFor,
  appShowsCount,
  effectiveVideoStatus,
  hasPendingReplacement,
  inAppState,
  moveEpisode,
  moveEpisodeTo,
  rowMenu,
  type EditorEpisode,
  type RowAction,
} from './editor-rules';

/**
 * Fixed columns sized to their content, so the Title column always keeps at least 6rem. The old widths
 * (34rem fixed) were wider than the episodes column at 1280 px, which squeezed Title to zero and let the
 * TITLE header spill into VIDEO.
 */
const GRID = 'grid grid-cols-[1.75rem_minmax(6rem,1fr)_6.75rem_3.75rem_5.5rem_8.5rem] items-center gap-2';

const PILL: Record<'ready' | 'processing' | 'failed' | 'uploading', string> = {
  ready: 'border-line bg-accent text-white',
  processing: 'border-amber-600 bg-amber-50 text-amber-800',
  failed: 'border-red-700 bg-red-50 text-red-800',
  uploading: 'border-neutral-500 border-dashed bg-surface text-neutral-800',
};

type Props = {
  episodes: readonly EditorEpisode[];
  freeEpisodeCount: number;
  selectedId: string | null;
  progress: Readonly<Record<string, number>>;
  canPreview: boolean;
  seriesStatus: SeriesStatus | null;
  now: Date;
  onSelect: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
  /** True while another save is running: reordering waits so two reorders never overlap. */
  reorderDisabled?: boolean;
  onAction: (action: RowAction, episode: EditorEpisode) => void;
  onEditDetails: () => void;
};

export function EpisodeTable({
  episodes,
  freeEpisodeCount,
  selectedId,
  progress,
  canPreview,
  seriesStatus,
  now,
  onSelect,
  onReorder,
  reorderDisabled = false,
  onAction,
  onEditDetails,
}: Props) {
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const ids = episodes.map((e) => e.id);

  // An open row menu closes on Escape and on a press anywhere outside it.
  useEffect(() => {
    if (menuFor === null) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      // The ⋯ button toggles the menu itself; closing here too would make its click reopen it.
      if (target.closest('[data-menu-toggle]')) return;
      if (menuRef.current && !menuRef.current.contains(target)) setMenuFor(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuFor(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuFor]);

  return (
    <section aria-label="Episodes" className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-extrabold">Episodes · {episodes.length}</h2>
        <p className="text-sm text-neutral-600">
          {appShowsCaption(appShowsCount(episodes, now), seriesStatus)} · drag or use ↑ ↓ to reorder
        </p>
        <button
          type="button"
          onClick={onEditDetails}
          className="rounded-lg border-2 border-line px-3 py-1 text-sm font-semibold hover:bg-neutral-100"
        >
          Edit series details
        </button>
      </div>

      <div className="rounded-lg border-2 border-line">
        <div className={`${GRID} border-b-2 border-line bg-neutral-100 px-3 py-2 text-xs font-bold tracking-wider`}>
          <span>#</span>
          <span>TITLE</span>
          <span>VIDEO</span>
          <span>ACCESS</span>
          <span>IN APP</span>
          <span className="text-right">EDIT</span>
        </div>
        <ul>
          {episodes.map((episode, index) => {
            const status = effectiveVideoStatus(episode, now);
            const percent = progress[episode.id];
            const inApp = inAppState(episode, episodes, now);
            const access = accessFor(episode.position, freeEpisodeCount);
            const menu = rowMenu(episode, now, canPreview, percent !== undefined);
            const label = `EP ${episode.position}`;
            return (
              <li
                key={episode.id}
                draggable={!reorderDisabled}
                onDragStart={(event) => {
                  // Firefox refuses to start an HTML5 drag without data being set.
                  event.dataTransfer.setData('text/plain', episode.id);
                  event.dataTransfer.effectAllowed = 'move';
                  setDragIndex(index);
                }}
                onDragOver={(event) => {
                  // File drags are not row drags: leave them to the window-level guard in AdminShell,
                  // so a dropped video never turns into browser navigation.
                  if (event.dataTransfer.types.includes('Files')) return;
                  event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragIndex !== null && !reorderDisabled) {
                    const next = moveEpisodeTo(ids, dragIndex, index);
                    if (next) onReorder(next);
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`${GRID} relative border-b border-neutral-300 px-3 py-3 last:border-b-0 ${
                  selectedId === episode.id ? 'bg-neutral-100' : ''
                }`}
              >
                <span className="font-bold">{episode.position}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium" title={episode.title?.trim() || `Episode ${episode.position}`}>
                    {episode.title?.trim() || `Episode ${episode.position}`}
                  </span>
                </span>
                <span className="flex flex-col items-start gap-1">
                  <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${PILL[status]}`}>
                    {videoPillLabel(status, percent ?? null)}
                  </span>
                  {status === 'ready' && hasPendingReplacement(episode, now) ? (
                    <span className="text-xs text-amber-800">Replacement uploading…</span>
                  ) : null}
                  {status === 'failed' ? (
                    <button
                      type="button"
                      onClick={() => onAction('retry', episode)}
                      aria-label={`Retry upload for ${label}`}
                      className="text-xs font-semibold underline"
                    >
                      Retry
                    </button>
                  ) : null}
                </span>
                <span className="text-sm">{access === 'free' ? 'Free' : 'Locked'}</span>
                <span className="text-sm">
                  {inApp.state === 'live' ? <b>Live</b> : null}
                  {inApp.state === 'draft' ? <span className="text-neutral-600">Draft</span> : null}
                  {inApp.state === 'held_back' ? (
                    <span className="text-amber-800">
                      <b>Held back</b>
                      <span className="block text-xs">Waits for EP {inApp.waitsForPosition}</span>
                    </span>
                  ) : null}
                </span>
                <span className="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button
                    type="button"
                    aria-label={`Move ${label} up`}
                    disabled={index === 0 || reorderDisabled}
                    onClick={() => {
                      const next = moveEpisode(ids, index, -1);
                      if (next) onReorder(next);
                    }}
                    className="rounded border border-neutral-400 px-1.5 text-sm enabled:hover:bg-neutral-100 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${label} down`}
                    disabled={index === episodes.length - 1 || reorderDisabled}
                    onClick={() => {
                      const next = moveEpisode(ids, index, 1);
                      if (next) onReorder(next);
                    }}
                    className="rounded border border-neutral-400 px-1.5 text-sm enabled:hover:bg-neutral-100 disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelect(episode.id)}
                    aria-label={`Edit ${label}`}
                    className="rounded-lg border-2 border-line px-2.5 py-0.5 text-sm font-semibold hover:bg-neutral-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`More actions for ${label}`}
                    data-menu-toggle
                    aria-haspopup="menu"
                    aria-expanded={menuFor === episode.id}
                    onClick={() => setMenuFor(menuFor === episode.id ? null : episode.id)}
                    className="rounded border border-neutral-400 px-1.5 text-sm hover:bg-neutral-100"
                  >
                    ⋯
                  </button>
                </span>
                {menuFor === episode.id ? (
                  <div
                    ref={menuRef}
                    role="menu"
                    aria-label={`${label} actions`}
                    className="absolute right-3 top-full z-10 w-52 rounded-lg border-2 border-line bg-surface p-1 shadow-lg"
                  >
                    <p className="px-2 py-1 text-xs font-bold tracking-wider text-neutral-500">
                      {label} · {episode.is_published ? 'LIVE' : 'DRAFT'}
                    </p>
                    {menu.map((item) => (
                      <button
                        key={item.action}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        title={item.disabled ? item.hint : undefined}
                        onClick={() => {
                          setMenuFor(null);
                          onAction(item.action, episode);
                        }}
                        className="block w-full rounded px-2 py-1.5 text-left text-sm enabled:hover:bg-neutral-100 disabled:text-neutral-400"
                      >
                        {item.label}
                        {item.disabled && item.hint ? <span className="ml-1 text-xs">— {item.hint.toLowerCase()}</span> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
