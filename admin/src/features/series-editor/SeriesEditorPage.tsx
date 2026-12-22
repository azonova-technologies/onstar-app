import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  formatUpdated,
  needsAttentionLine,
  seriesSubLine,
  videosReadyLine,
  freeLabel,
  type SeriesStatus,
} from '../../lib/format';
import { confirmDiscard } from '../../lib/unsaved-guard';
import { DeleteSeriesDialog } from './DeleteSeriesDialog';
import { DropZone } from './DropZone';
import {
  EMPTY_SERIES_FORM,
  episodeCounts,
  episodesToPublishWithSeries,
  makeSeriesId,
  nextPosition,
  publishChecklist,
  sortByPosition,
  toFormValues,
  type EditorEpisode,
  type RowAction,
  type SeriesFormValues,
} from './editor-rules';
import { EpisodePanel } from './EpisodePanel';
import { EpisodeTable } from './EpisodeTable';
import { PublishBar } from './PublishBar';
import {
  createSeries,
  deleteEpisode,
  deleteSeries,
  fetchEpisodes,
  fetchSeriesIds,
  insertEpisode,
  publishSeries,
  reorderEpisodes,
  setEpisodePublished,
  unpublishSeries,
  updateEpisodeFields,
  updateSeries,
} from './series-api';
import { SeriesDetailsForm } from './SeriesDetailsForm';
import { uploadEpisodeVideo, useUploadProgress, validateVideo } from './upload-flow';
import { episodesKey, SERIES_OVERVIEW_KEY, seriesKey, useEpisodes, useSeries } from './use-series-editor';

const STATUS_STYLE: Record<SeriesStatus, string> = {
  live: 'bg-accent text-white border-line',
  draft: 'bg-surface text-ink border-line border-dashed',
  unpublished: 'bg-neutral-200 text-neutral-700 border-neutral-400',
};
const STATUS_LABEL: Record<SeriesStatus, string> = { live: 'Live', draft: 'Draft', unpublished: 'Unpublished' };

function isSeriesStatus(value: string): value is SeriesStatus {
  return value === 'live' || value === 'draft' || value === 'unpublished';
}

const STREAM_CODE = import.meta.env.VITE_STREAM_CUSTOMER_CODE?.trim() ?? '';
const APP_URL = import.meta.env.VITE_APP_URL?.trim() ?? '';

/** `/series/:id` and `/series/new` render this one page; the key resets all state when the id changes. */
export function SeriesEditorRoute() {
  const { id } = useParams();
  return <SeriesEditorPage key={id ?? 'new'} id={id} />;
}

type Notice = { tone: 'error' | 'info'; text: string };

function SeriesEditorPage({ id }: { id: string | undefined }) {
  const isNew = id === undefined;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const series = useSeries(id);
  const episodesQuery = useEpisodes(id);
  const progress = useUploadProgress((state) => state.percent);

  const [view, setView] = useState<'episodes' | 'details'>(isNew ? 'details' : 'episodes');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [posterScope] = useState(() => `pending-${Math.random().toString(36).slice(2, 10)}`);
  const replaceTarget = useRef<string | null>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const adding = useRef(false);
  const detailsDirty = useRef(false);
  const onDetailsDirty = useCallback((dirty: boolean) => {
    detailsDirty.current = dirty;
  }, []);
  /** Leaving the details form with edits asks first. */
  const leaveDetails = () => {
    if (detailsDirty.current && !confirmDiscard()) return;
    setView('episodes');
  };

  const now = new Date();
  const episodes = useMemo(() => sortByPosition(episodesQuery.data ?? []), [episodesQuery.data]);
  const row = series.data ?? null;
  const status: SeriesStatus | null = row && isSeriesStatus(row.status) ? row.status : null;

  const refresh = useCallback(async () => {
    if (id !== undefined) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: episodesKey(id) }),
        queryClient.invalidateQueries({ queryKey: seriesKey(id) }),
        queryClient.invalidateQueries({ queryKey: SERIES_OVERVIEW_KEY }),
      ]);
    }
  }, [id, queryClient]);

  /** Runs a database action with one busy flag and one error banner. */
  async function run(action: () => Promise<void>, doneMessage?: string): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await refresh();
      if (doneMessage) setNotice({ tone: 'info', text: doneMessage });
      return true;
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Something went wrong' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  // --- video upload -----------------------------------------------------------------------

  async function startUpload(episodeId: string, file: File): Promise<void> {
    if (id === undefined) return;
    void uploadEpisodeVideo(id, episodeId, file, () => void refresh());
    await refresh();
  }

  async function addEpisodeFromFile(file: File): Promise<void> {
    if (id === undefined) return;
    // One add at a time: two overlapping adds would both pick the same next position.
    if (adding.current) {
      setNotice({ tone: 'error', text: 'Another episode is still being added. Wait a moment and drop the next file.' });
      return;
    }
    adding.current = true;
    setNotice(null);
    try {
      const problem = await validateVideo(file);
      if (problem) {
        setNotice({ tone: 'error', text: problem });
        return;
      }
      // Position comes from the database, not from a possibly stale list on screen.
      const position = nextPosition(await fetchEpisodes(id));
      const episodeId = await insertEpisode(id, position, `Episode ${position}`);
      setSelectedId(episodeId);
      await startUpload(episodeId, file);
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Could not add the episode' });
    } finally {
      adding.current = false;
    }
  }

  async function replaceVideoFromFile(episodeId: string, file: File): Promise<void> {
    setNotice(null);
    const problem = await validateVideo(file);
    if (problem) {
      setNotice({ tone: 'error', text: problem });
      return;
    }
    await startUpload(episodeId, file);
  }

  function pickVideoFor(episode: EditorEpisode): void {
    if (episode.is_published && !window.confirm('This episode is live. Replacing the video hides it from the app until the new video is ready. Continue?')) {
      return;
    }
    replaceTarget.current = episode.id;
    replaceInput.current?.click();
  }

  // --- row actions ------------------------------------------------------------------------

  function onRowAction(action: RowAction, episode: EditorEpisode): void {
    switch (action) {
      case 'retry':
      case 'replace':
        pickVideoFor(episode);
        return;
      case 'preview':
        if (STREAM_CODE && episode.stream_uid) {
          window.open(`https://customer-${STREAM_CODE}.cloudflarestream.com/${episode.stream_uid}/iframe`, '_blank', 'noopener,noreferrer');
        }
        return;
      case 'unpublish':
        void run(() => setEpisodePublished(episode.id, false), `EP ${episode.position} unpublished.`);
        return;
      case 'delete': {
        if (!window.confirm(`Delete draft EP ${episode.position}? This cannot be undone.`)) return;
        const remaining = episodes.filter((e) => e.id !== episode.id).map((e) => e.id);
        if (selectedId === episode.id) setSelectedId(null);
        void run(() => deleteEpisode(episode.series_id, episode.id, remaining), `EP ${episode.position} deleted.`);
        return;
      }
    }
  }

  // --- render ------------------------------------------------------------------------------

  if (!isNew && series.isLoading) return null;

  if (!isNew && series.isError) {
    return (
      <div className="flex max-w-md flex-col items-start gap-3 pt-16" role="alert">
        <h1 className="text-2xl font-extrabold">Couldn’t load this series</h1>
        <p className="text-neutral-700">Check your connection. Unsaved edits are kept.</p>
        <button type="button" onClick={() => void series.refetch()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
          Try again
        </button>
      </div>
    );
  }

  if (!isNew && !row) {
    return (
      <div className="flex max-w-md flex-col items-start gap-3 pt-16">
        <h1 className="text-2xl font-extrabold">Series not found</h1>
        <Link to="/" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
          ← Back to Series
        </Link>
      </div>
    );
  }

  const saved: SeriesFormValues = row ? toFormValues(row) : EMPTY_SERIES_FORM;

  async function onSaveSeries(values: SeriesFormValues): Promise<void> {
    setSaveError(null);
    setBusy(true);
    try {
      if (id === undefined) {
        const newId = makeSeriesId(values.title, await fetchSeriesIds());
        await createSeries(newId, values);
        await queryClient.invalidateQueries({ queryKey: SERIES_OVERVIEW_KEY });
        void navigate(`/series/${newId}`, { replace: true });
      } else {
        await updateSeries(id, values);
        await refresh();
        setNotice({ tone: 'info', text: 'Series details saved.' });
        setView('episodes');
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  const title = row?.title ?? 'New series';
  const header = (
    <div className="mb-6">
      <p className="text-sm text-neutral-600">
        <Link to="/" className="underline">
          Series
        </Link>{' '}
        › {title}
      </p>
      <div className="mt-1 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          {status ? (
            <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
          ) : null}
        </div>
        {row ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (view === 'details' ? leaveDetails() : setView('details'))}
              className="rounded-lg border-2 border-line px-3 py-1.5 text-sm font-semibold hover:bg-neutral-100"
            >
              {view === 'details' ? 'Back to episodes' : 'Edit series details'}
            </button>
            {APP_URL ? (
              <a
                href={`${APP_URL.replace(/\/+$/, '')}/series/${row.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border-2 border-line px-3 py-1.5 text-sm font-semibold hover:bg-neutral-100"
              >
                Preview in app
              </a>
            ) : (
              <button type="button" disabled title="Set VITE_APP_URL to enable" className="rounded-lg border-2 border-neutral-300 px-3 py-1.5 text-sm font-semibold text-neutral-400">
                Preview in app
              </button>
            )}
            <button type="button" onClick={() => { setDeleteError(null); setDeleting(true); }} className="rounded-lg border-2 border-red-700 px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-50">
              Delete series
            </button>
          </div>
        ) : null}
      </div>
      {row ? (
        <p className="mt-1 text-sm text-neutral-600">
          Released {episodes.filter((e) => e.is_published).length} · Planned {row.planned_episodes} ·{' '}
          {seriesSubLine(row.genre, row.language, row.run_status === 'completed' ? 'completed' : 'ongoing')}
        </p>
      ) : null}
      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`mt-3 rounded-lg border-2 px-3 py-2 text-sm font-semibold ${notice.tone === 'error' ? 'border-red-700 bg-red-50 text-red-800' : 'border-line bg-neutral-50'}`}
        >
          {notice.text}
        </p>
      ) : null}
    </div>
  );

  if (view === 'details' || !row) {
    return (
      <div>
        {header}
        <SeriesDetailsForm
          saved={saved}
          posterScopeId={id ?? posterScope}
          saving={busy}
          saveError={saveError}
          onSave={(values) => void onSaveSeries(values)}
          onCancel={() => (isNew ? void navigate('/') : setView('episodes'))}
          onDirtyChange={onDetailsDirty}
        />
      </div>
    );
  }

  const counts = episodeCounts(episodes, now);
  const checklist = publishChecklist(row, episodes, now);
  const selected = episodes.find((e) => e.id === selectedId) ?? null;
  const reorder = (ordered: string[]) => {
    if (busy) return;
    void run(() => reorderEpisodes(row.id, ordered));
  };

  return (
    <div>
      {header}

      <div className="mb-6 grid grid-cols-4 gap-4">
        <Stat label="Videos ready" value={videosReadyLine(counts.ready, counts.total)} />
        <Stat label="Needs attention" value={needsAttentionLine(counts)} />
        <Stat label="Free episodes" value={freeLabel(row.free_episode_count)} />
        <Stat label="Last change" value={formatUpdated(row.updated_at, now)} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_20rem] items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          {episodesQuery.isError ? (
            <div role="alert" className="flex flex-col items-center gap-2 rounded-lg border-2 border-line px-6 py-10 text-center">
              <h2 className="text-lg font-extrabold">Couldn’t load episodes</h2>
              <p className="text-sm text-neutral-600">Check your connection. Unsaved edits are kept.</p>
              <button type="button" onClick={() => void episodesQuery.refetch()} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
                Try again
              </button>
            </div>
          ) : episodesQuery.isLoading ? null : episodes.length === 0 ? (
            <div>
              <h2 className="mb-2 text-lg font-extrabold">Episodes · 0</h2>
              <DropZone
                title="Drop EP 1, EP 2… here"
                hint="MP4 or MOV · 9:16 · up to 5 min · one file at a time"
                buttonLabel="Choose files"
                accept="video/mp4,video/quicktime,.mp4,.mov"
                onFile={(file) => void addEpisodeFromFile(file)}
              />
            </div>
          ) : (
            <EpisodeTable
              episodes={episodes}
              freeEpisodeCount={row.free_episode_count}
              selectedId={selectedId}
              progress={progress}
              canPreview={STREAM_CODE !== ''}
              seriesStatus={status}
              now={now}
              onSelect={setSelectedId}
              onReorder={reorder}
              reorderDisabled={busy}
              onAction={onRowAction}
              onEditDetails={() => setView('details')}
            />
          )}
        </div>

        <div className="flex flex-col gap-4">
          {episodes.length > 0 ? (
            <DropZone
              title="Add episode"
              hint="Drop a vertical video here · MP4 or MOV · 9:16 · up to 5 min"
              buttonLabel="Choose file"
              accept="video/mp4,video/quicktime,.mp4,.mov"
              onFile={(file) => void addEpisodeFromFile(file)}
            />
          ) : null}
          {selected ? (
            <EpisodePanel
              key={selected.id}
              episode={selected}
              freeEpisodeCount={row.free_episode_count}
              progress={progress[selected.id] ?? null}
              busy={busy}
              now={now}
              onChangeAccess={() => setView('details')}
              onPickVideo={() => pickVideoFor(selected)}
              onClose={() => setSelectedId(null)}
              onSave={(fields, publish) =>
                void run(async () => {
                  await updateEpisodeFields(selected.id, { title: fields.title.trim(), cliffhanger: fields.cliffhanger.trim() === '' ? null : fields.cliffhanger.trim() });
                  if (publish) await setEpisodePublished(selected.id, true);
                }, publish ? `EP ${selected.position} published.` : 'Episode saved.')
              }
            />
          ) : null}
        </div>
      </div>

      <PublishBar
        checklist={checklist}
        isLive={status === 'live'}
        busy={busy}
        onPublish={() => void run(() => publishSeries(row.id, episodesToPublishWithSeries(episodes, now).map((e) => e.id)), 'Series published.')}
        onUnpublish={() => void run(() => unpublishSeries(row.id), 'Series unpublished.')}
      />

      <input
        ref={replaceInput}
        type="file"
        accept="video/mp4,video/quicktime,.mp4,.mov"
        aria-label="Choose replacement video"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          const target = replaceTarget.current;
          if (file && target) void replaceVideoFromFile(target, file);
        }}
      />

      {deleting ? (
        <DeleteSeriesDialog
          title={row.title}
          status={row.status}
          episodeCount={episodes.length}
          busy={busy}
          error={deleteError}
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            setBusy(true);
            deleteSeries(row.id)
              .then(async () => {
                await queryClient.invalidateQueries({ queryKey: SERIES_OVERVIEW_KEY });
                void navigate('/', { replace: true });
              })
              .catch((error: unknown) => setDeleteError(error instanceof Error ? error.message : 'Could not delete'))
              .finally(() => setBusy(false));
          }}
        />
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border-2 border-line px-4 py-3">
      <p className="text-xs font-bold tracking-wider text-neutral-500">{label.toUpperCase()}</p>
      <p className="mt-1 text-lg font-extrabold">{value}</p>
    </div>
  );
}
