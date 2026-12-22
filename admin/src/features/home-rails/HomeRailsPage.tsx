import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import type { SeriesStatus } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { useUnsavedGuard } from '../../lib/unsaved-guard';
import { HERO_SLOTS } from '../series-editor/editor-rules';
import { SERIES_OVERVIEW_KEY, useSeriesOverview } from '../series-list/use-series-overview';
import {
    changedPlacements,
    effectivePlacement,
    placementWrites,
    rollbackWrites,
    sortPlacements,
    validatePlacements,
    type Placement,
    type PlacementEdits,
    type PlacementRow,
} from './placement-rules';

const GRID = 'grid grid-cols-[3rem_minmax(12rem,1fr)_7rem_12rem_10rem] items-center gap-4';
const FIELD = 'w-full rounded-lg border-2 border-line px-3 py-1.5 text-sm';

const STATUS_LABEL: Record<SeriesStatus, string> = { live: 'Live', draft: 'Draft', unpublished: 'Unpublished' };
const STATUS_STYLE: Record<SeriesStatus, string> = {
  live: 'bg-accent text-white border-line',
  draft: 'bg-surface text-ink border-line border-dashed',
  unpublished: 'bg-neutral-200 text-neutral-700 border-neutral-400',
};

async function applyWrites(writes: ReturnType<typeof placementWrites>): Promise<void> {
  for (const write of writes) {
    const { error } = await supabase.from('series').update(write.values).eq('id', write.id);
    if (error) throw new Error(error.message);
  }
}

/** Writes row by row (no transaction available), and puts the saved values back if one write fails. */
async function savePlacements(rows: readonly PlacementRow[], edits: PlacementEdits): Promise<void> {
  const changes = changedPlacements(rows, edits);
  try {
    await applyWrites(placementWrites(changes));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save';
    try {
      await applyWrites(rollbackWrites(changes));
    } catch {
      throw new Error(`${message}. Some placements may be half-saved: reload this page and check them.`);
    }
    throw new Error(`${message}. Nothing was changed.`);
  }
}

/** Home rails & banners: where each series sits on the app's Home screen (Featured banner and Trending rail). */
export function HomeRailsPage() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useSeriesOverview();
  const [edits, setEdits] = useState<PlacementEdits>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const rows = useMemo<PlacementRow[]>(
    () =>
      sortPlacements(
        (data ?? []).map((r) => ({
          id: r.id,
          title: r.title,
          status: r.status,
          poster_url: r.poster_url,
          playable_episodes: r.playable,
          hero_position: r.hero_position,
          trending_rank: r.trending_rank,
        })),
      ),
    [data],
  );
  const errors = useMemo(() => validatePlacements(rows, edits), [rows, edits]);
  const changes = changedPlacements(rows, edits);
  const hasErrors = Object.keys(errors).length > 0;
  useUnsavedGuard(changes.length > 0);

  if (isPending) return <div aria-busy="true" className="min-h-64" />;
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-24 text-center">
        <h2 className="text-xl font-bold">Couldn’t load series</h2>
        <p className="text-neutral-600">Check your connection.</p>
        <button type="button" onClick={() => void refetch()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
          Try again
        </button>
      </div>
    );
  }

  const edit = (id: string, patch: Partial<Placement>) => {
    setNotice(null);
    setEdits((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  };

  const onSave = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await savePlacements(rows, edits);
      await queryClient.invalidateQueries({ queryKey: SERIES_OVERVIEW_KEY });
      setEdits({});
      setNotice({ tone: 'info', text: 'Home placement saved. The app shows it on the next Home refresh.' });
    } catch (error) {
      await queryClient.invalidateQueries({ queryKey: SERIES_OVERVIEW_KEY });
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Could not save' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-semibold tracking-widest text-neutral-500">HOME RAILS &amp; BANNERS</p>
        <h1 className="text-3xl font-extrabold">Home placement</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Featured position puts a series in the Home featured banner — up to {HERO_SLOTS} rotate, in order. Trending rank orders the
          Trending rail. Only <b>live</b> series with a playable episode appear on Home.
        </p>
      </header>

      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-lg border-2 px-3 py-2 text-sm font-semibold ${notice.tone === 'error' ? 'border-red-700 bg-red-50 text-red-800' : 'border-line bg-neutral-50'}`}
        >
          {notice.text}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <h2 className="text-xl font-bold">No series yet</h2>
          <Link to="/series/new" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
            + New series
          </Link>
        </div>
      ) : (
        <section aria-label="Home placement" className="rounded-xl border-2 border-line">
          <div className={`${GRID} border-b-2 border-line px-4 py-3 text-xs font-semibold tracking-widest text-neutral-600`}>
            <span />
            <span>SERIES</span>
            <span>STATUS</span>
            <span>FEATURED POSITION</span>
            <span>TRENDING RANK</span>
          </div>
          <ul>
            {rows.map((row) => {
              const value = effectivePlacement(row, edits);
              const rowErrors = errors[row.id] ?? {};
              const heroId = `hero-${row.id}`;
              const trendingId = `trending-${row.id}`;
              return (
                <li key={row.id} className={`${GRID} border-b border-neutral-300 px-4 py-3 last:border-b-0`}>
                  {row.poster_url ? (
                    <img key={row.poster_url} src={row.poster_url} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className="aspect-[9/16] w-12 rounded border border-neutral-300 object-cover" />
                  ) : (
                    <span aria-hidden="true" className="aspect-[9/16] w-12 rounded border border-dashed border-neutral-400 bg-neutral-100" />
                  )}
                  <div className="min-w-0">
                    <Link to={`/series/${row.id}`} className="block truncate font-bold hover:underline">
                      {row.title}
                    </Link>
                    {(row.hero_position !== null || row.trending_rank !== null) && (row.status !== 'live' || row.playable_episodes < 1) ? (
                      <p className="text-xs font-semibold text-red-800">Placed, but not shown in the app: {row.status !== 'live' ? 'not live' : 'no playable EP 1'}</p>
                    ) : null}
                  </div>
                  <div>
                    <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-semibold ${STATUS_STYLE[row.status]}`}>
                      {STATUS_LABEL[row.status]}
                    </span>
                  </div>
                  <div>
                    <label htmlFor={heroId} className="sr-only">
                      Featured position for {row.title}
                    </label>
                    <select
                      id={heroId}
                      value={value.hero_position === null ? '' : String(value.hero_position)}
                      onChange={(e) => edit(row.id, { hero_position: e.target.value === '' ? null : Number(e.target.value) })}
                      aria-invalid={Boolean(rowErrors.hero_position)}
                      className={FIELD}
                    >
                      <option value="">Not featured</option>
                      {Array.from({ length: HERO_SLOTS }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    {rowErrors.hero_position ? <p role="alert" className="mt-1 text-xs font-semibold text-red-800">{rowErrors.hero_position}</p> : null}
                  </div>
                  <div>
                    <label htmlFor={trendingId} className="sr-only">
                      Trending rank for {row.title}
                    </label>
                    <input
                      id={trendingId}
                      type="number"
                      min={1}
                      value={value.trending_rank ?? ''}
                      placeholder="Not ranked"
                      onChange={(e) => edit(row.id, { trending_rank: e.target.value === '' ? null : Number(e.target.value) })}
                      aria-invalid={Boolean(rowErrors.trending_rank)}
                      className={FIELD}
                    />
                    {rowErrors.trending_rank ? <p role="alert" className="mt-1 text-xs font-semibold text-red-800">{rowErrors.trending_rank}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex items-center justify-between border-t-2 border-line pt-4">
        <p className="flex items-center gap-2 text-sm font-semibold" role="status">
          {changes.length > 0 ? (
            <>
              <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
              {changes.length === 1 ? '1 unsaved change' : `${changes.length} unsaved changes`}
            </>
          ) : (
            <span className="text-neutral-500">All changes saved</span>
          )}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || changes.length === 0}
            onClick={() => {
              setEdits({});
              setNotice(null);
            }}
            className="rounded-lg border-2 border-line px-4 py-2 text-sm font-semibold enabled:hover:bg-neutral-100 disabled:opacity-40"
          >
            Discard
          </button>
          <button
            type="button"
            disabled={busy || changes.length === 0 || hasErrors}
            onClick={() => void onSave()}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-accent-hover disabled:opacity-40"
          >
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
