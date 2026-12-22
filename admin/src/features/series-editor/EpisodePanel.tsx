import { useState } from 'react';

import { accessReadout, formatClock, formatDuration } from '../../lib/format';
import {
  accessFor,
  canPublishEpisode,
  effectiveVideoStatus,
  hasPendingReplacement,
  type EditorEpisode,
} from './editor-rules';

type Props = {
  episode: EditorEpisode;
  freeEpisodeCount: number;
  progress: number | null;
  busy: boolean;
  now: Date;
  onChangeAccess: () => void;
  onPickVideo: () => void;
  onSave: (fields: { title: string; cliffhanger: string }, publish: boolean) => void;
  onClose: () => void;
};

/** Right-hand panel of wireframe p.2: title, cliffhanger, video, derived access, Save draft / Publish episode. */
export function EpisodePanel({ episode, freeEpisodeCount, progress, busy, now, onChangeAccess, onPickVideo, onSave, onClose }: Props) {
  const [title, setTitle] = useState(episode.title ?? '');
  const [cliffhanger, setCliffhanger] = useState(episode.cliffhanger ?? '');
  const status = effectiveVideoStatus(episode, now);
  const replacing = hasPendingReplacement(episode, now);
  const access = accessFor(episode.position, freeEpisodeCount);
  const titleMissing = title.trim() === '';
  const canPublish = canPublishEpisode(episode, now) && !titleMissing;

  return (
    <section aria-label={`Edit EP ${episode.position}`} className="rounded-lg border-2 border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold">Edit EP {episode.position}</h2>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              episode.is_published ? 'border-line bg-accent text-white' : 'border-dashed border-line'
            }`}
          >
            {episode.is_published ? 'Live' : 'Draft'}
          </span>
          <button type="button" onClick={onClose} aria-label="Close episode panel" className="rounded border border-neutral-400 px-2 text-sm hover:bg-neutral-100">
            ✕
          </button>
        </div>
      </div>

      <label className="block text-sm font-bold" htmlFor="ep-title">
        Episode title
      </label>
      <input
        id="ep-title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        aria-invalid={titleMissing}
        className="mb-3 mt-1 w-full rounded-lg border-2 border-line px-3 py-1.5"
      />

      <label className="block text-sm font-bold" htmlFor="ep-cliff">
        Cliffhanger line
      </label>
      <input
        id="ep-cliff"
        value={cliffhanger}
        onChange={(event) => setCliffhanger(event.target.value)}
        className="mt-1 w-full rounded-lg border-2 border-line px-3 py-1.5"
      />
      <p className="mb-3 mt-1 text-xs text-neutral-600">One line shown on the Up next card.</p>

      <p className="text-sm font-bold">Video</p>
      <div className="mb-3 mt-1 rounded-lg border border-neutral-400 p-3 text-sm">
        {status === 'ready' ? (
          <p>
            Ready{episode.duration_seconds ? ` · ${formatDuration(episode.duration_seconds)}` : ''}
          </p>
        ) : null}
        {status === 'ready' && replacing ? (
          <p role="status" className="mt-1 text-amber-800">
            Replacement video {progress === null ? 'uploading or processing' : `uploading ${Math.round(progress)}%`}
            {episode.pending_upload_started_at ? ` · started ${formatClock(episode.pending_upload_started_at)}` : ''}. The current video stays live until it is ready.
          </p>
        ) : null}
        {status === 'ready' && !replacing && episode.error_reason ? (
          <p role="alert" className="mt-1 text-red-800">
            Last replacement did not go through: {episode.error_reason}
          </p>
        ) : null}
        {status === 'processing' ? (
          <p>Processing{episode.upload_started_at ? ` · started ${formatClock(episode.upload_started_at)}` : ''}</p>
        ) : null}
        {status === 'uploading' ? (
          <p>{progress === null ? 'Uploading…' : `Uploading ${Math.round(progress)}%`}</p>
        ) : null}
        {status === 'failed' ? (
          <div role="alert">
            <p className="font-bold text-red-800">Video failed</p>
            <p className="text-red-800">{episode.error_reason ?? 'The video could not be processed. Upload it again.'}</p>
          </div>
        ) : null}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={onPickVideo}
            disabled={(status === 'uploading' && progress !== null) || replacing}
            className="rounded-lg border-2 border-line px-3 py-1 text-xs font-semibold enabled:hover:bg-neutral-100 disabled:opacity-40"
          >
            {status === 'failed' ? 'Retry upload' : 'Replace video'}
          </button>
        </div>
      </div>
      <p className="text-sm font-bold">Access</p>
      <p className="mb-4 mt-1 text-sm">
        {accessReadout(access, freeEpisodeCount)}{' '}
        <button type="button" onClick={onChangeAccess} className="font-semibold underline">
          Change
        </button>
      </p>

      <div className="flex gap-2">
        {episode.is_published ? (
          <button
            type="button"
            disabled={busy || titleMissing}
            onClick={() => onSave({ title, cliffhanger }, false)}
            className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white enabled:hover:bg-accent-hover disabled:opacity-40"
          >
            Save changes
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={busy || titleMissing}
              onClick={() => onSave({ title, cliffhanger }, false)}
              className="flex-1 rounded-lg border-2 border-line px-3 py-2 text-sm font-semibold enabled:hover:bg-neutral-100 disabled:opacity-40"
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={busy || !canPublish}
              title={canPublish ? undefined : titleMissing ? 'Enter a title first' : 'Available when the video is ready'}
              onClick={() => onSave({ title, cliffhanger }, true)}
              className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white enabled:hover:bg-accent-hover disabled:opacity-40"
            >
              Publish episode
            </button>
          </>
        )}
      </div>
    </section>
  );
}
