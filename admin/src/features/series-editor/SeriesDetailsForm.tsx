import { useEffect, useMemo, useRef, useState } from 'react';

import { requestPosterUpload, uploadPosterFile } from '../../lib/uploads';
import { capitalise, freeLabel } from '../../lib/format';
import { confirmDiscard, useUnsavedGuard } from '../../lib/unsaved-guard';
import {
  checkPosterFile,
  GENRES,
  LANGUAGES,
  parseList,
  validateSeriesForm,
  hasErrors,
  isDirty,
  type SeriesFormValues,
} from './editor-rules';
import { DropZone } from './DropZone';

type Props = {
  /** Last saved values (the baseline for the unsaved-changes dot). */
  saved: SeriesFormValues;
  /** The id used to namespace poster keys; a placeholder for a series that is not saved yet. */
  posterScopeId: string;
  saving: boolean;
  saveError: string | null;
  onSave: (values: SeriesFormValues) => void;
  onCancel: () => void;
  /** Reports whether the form holds unsaved edits, so the page can ask before switching away. */
  onDirtyChange?: (dirty: boolean) => void;
};

const FIELD = 'mt-1 w-full rounded-lg border-2 border-line px-3 py-1.5';

function options(list: readonly string[], current: string): string[] {
  return current !== '' && !list.includes(current) ? [...list, current] : [...list];
}

/** Wireframe p.3. Free-episode stepper is the only place free access is set. */
export function SeriesDetailsForm({ saved, posterScopeId, saving, saveError, onSave, onCancel, onDirtyChange }: Props) {
  const [values, setValues] = useState<SeriesFormValues>(saved);
  const [tagsText, setTagsText] = useState(saved.tags.join(', '));
  const [castText, setCastText] = useState(saved.cast_members.join(', '));
  // Kept as text so the box can be emptied; an empty box means 0 (not set).
  const [plannedText, setPlannedText] = useState(saved.planned_episodes > 0 ? String(saved.planned_episodes) : '');
  const [posterBusy, setPosterBusy] = useState(false);
  const [bannerBusy, setBannerBusy] = useState(false);

  const current = useMemo<SeriesFormValues>(
    () => ({ ...values, tags: parseList(tagsText), cast_members: parseList(castText) }),
    [values, tagsText, castText],
  );
  const errors = useMemo(() => validateSeriesForm(current), [current]);
  const dirty = isDirty(saved, current);
  useUnsavedGuard(dirty);
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  const set = <K extends keyof SeriesFormValues>(key: K, value: SeriesFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const stepperId = 'free-count';

  return (
    <form
      aria-label="Series details"
      onSubmit={(event) => {
        event.preventDefault();
        if (!hasErrors(errors)) onSave(current);
      }}
    >
      <h2 className="mb-4 text-2xl font-extrabold">Series details</h2>

      <div className="grid grid-cols-[16rem_minmax(0,1fr)] gap-8">
        <div className="flex flex-col gap-6">
          <ArtworkUpload
            label="Poster"
            noun="poster"
            aspectClass="aspect-[9/16]"
            hint="JPG, PNG or WebP · up to 2 MB"
            scopeId={posterScopeId}
            url={current.poster_url}
            onBusyChange={setPosterBusy}
            onUploaded={(url, key) => setValues((v) => ({ ...v, poster_url: url, poster_r2_key: key }))}
          />
          <ArtworkUpload
            label="Desktop banner (optional)"
            noun="banner"
            aspectClass="aspect-video"
            hint="16:9, at least 1920 px wide · JPG, PNG or WebP · up to 2 MB. Without one, the desktop hero uses the poster."
            scopeId={posterScopeId}
            url={current.banner_url}
            onBusyChange={setBannerBusy}
            onUploaded={(url, key) => setValues((v) => ({ ...v, banner_url: url, banner_r2_key: key }))}
          />

          <div>
            <p className="text-sm font-bold">Access</p>
            <p id={`${stepperId}-label`} className="mt-1 text-sm font-semibold">
              Free episodes
            </p>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                aria-label="Fewer free episodes"
                disabled={current.free_episode_count <= 0}
                onClick={() => set('free_episode_count', Math.max(0, current.free_episode_count - 1))}
                className="h-8 w-8 rounded-lg border-2 border-line font-bold enabled:hover:bg-neutral-100 disabled:opacity-30"
              >
                −
              </button>
              <output id={stepperId} aria-labelledby={`${stepperId}-label`} className="w-8 text-center text-lg font-bold">
                {current.free_episode_count}
              </output>
              <button
                type="button"
                aria-label="More free episodes"
                onClick={() => set('free_episode_count', current.free_episode_count + 1)}
                className="h-8 w-8 rounded-lg border-2 border-line font-bold hover:bg-neutral-100"
              >
                +
              </button>
              <span className="text-sm">{freeLabel(current.free_episode_count) === 'None' ? 'No free episodes' : `${freeLabel(current.free_episode_count)} are free`}</span>
            </div>
            {errors.free_episode_count ? (
              <p role="alert" className="mt-1 text-sm font-semibold text-red-800">
                {errors.free_episode_count}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-neutral-600">The one place free access is set. The episode table’s Access column follows it.</p>
            <p className="mt-3 text-sm text-neutral-500">
              Unlock cost per locked episode · 60 coins <span className="rounded border border-neutral-400 px-1 text-xs">SOON</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="col-span-2">
            <label htmlFor="s-title" className="text-sm font-bold">
              Title
            </label>
            <input id="s-title" value={values.title} onChange={(e) => set('title', e.target.value)} aria-invalid={Boolean(errors.title)} className={FIELD} />
            {errors.title ? <p role="alert" className="mt-1 text-sm font-semibold text-red-800">{errors.title}</p> : null}
          </div>
          <div className="col-span-2">
            <label htmlFor="s-hook" className="text-sm font-bold">
              Hook
            </label>
            <input id="s-hook" value={values.hook} placeholder="One line that sells the series" onChange={(e) => set('hook', e.target.value)} className={FIELD} />
          </div>
          <div className="col-span-2">
            <label htmlFor="s-synopsis" className="text-sm font-bold">
              Synopsis
            </label>
            <textarea id="s-synopsis" rows={4} value={values.synopsis} placeholder="3–4 lines for the Series page" onChange={(e) => set('synopsis', e.target.value)} className={FIELD} />
          </div>
          <div>
            <label htmlFor="s-genre" className="text-sm font-bold">
              Genre
            </label>
            <select id="s-genre" value={values.genre} onChange={(e) => set('genre', e.target.value)} className={FIELD}>
              <option value="">Choose genre</option>
              {options(GENRES, values.genre).map((g) => (
                <option key={g} value={g}>
                  {capitalise(g)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="s-language" className="text-sm font-bold">
              Language
            </label>
            <select id="s-language" value={values.language} onChange={(e) => set('language', e.target.value)} className={FIELD}>
              <option value="">Choose language</option>
              {options(LANGUAGES, values.language).map((l) => (
                <option key={l} value={l}>
                  {capitalise(l)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="s-status" className="text-sm font-bold">
              Status
            </label>
            <select id="s-status" value={values.run_status} onChange={(e) => set('run_status', e.target.value === 'completed' ? 'completed' : 'ongoing')} className={FIELD}>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label htmlFor="s-planned" className="text-sm font-bold">
              Planned episodes
            </label>
            <input
              id="s-planned"
              type="number"
              min={0}
              value={plannedText}
              placeholder="Not set"
              onChange={(e) => {
                setPlannedText(e.target.value);
                set('planned_episodes', e.target.value === '' ? 0 : Number(e.target.value));
              }}
              aria-invalid={Boolean(errors.planned_episodes)}
              className={FIELD}
            />
            {errors.planned_episodes ? <p role="alert" className="mt-1 text-sm font-semibold text-red-800">{errors.planned_episodes}</p> : null}
          </div>
          <div className="col-span-2">
            <label htmlFor="s-tags" className="text-sm font-bold">
              Tags
            </label>
            <input id="s-tags" value={tagsText} placeholder="CEO, contract marriage" onChange={(e) => setTagsText(e.target.value)} className={FIELD} />
            <p className="mt-1 text-xs text-neutral-600">Separate with commas.</p>
          </div>
          <div className="col-span-2">
            <label htmlFor="s-cast" className="text-sm font-bold">
              Cast
            </label>
            <input id="s-cast" value={castText} placeholder="Lead actor, …" onChange={(e) => setCastText(e.target.value)} className={FIELD} />
          </div>

        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t-2 border-line pt-4">
        <p className="flex items-center gap-2 text-sm font-semibold" role="status">
          {dirty ? (
            <>
              <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
              Unsaved changes
            </>
          ) : (
            <span className="text-neutral-500">All changes saved</span>
          )}
          {saveError ? <span className="ml-3 text-red-800">{saveError}</span> : null}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => (!dirty || confirmDiscard() ? onCancel() : undefined)} className="rounded-lg border-2 border-line px-4 py-2 text-sm font-semibold hover:bg-neutral-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || posterBusy || bannerBusy || hasErrors(errors) || !dirty}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-accent-hover disabled:opacity-40"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
}

type ArtworkUploadProps = {
  label: string;
  noun: 'poster' | 'banner';
  aspectClass: string;
  hint: string;
  scopeId: string;
  url: string | null;
  onBusyChange: (busy: boolean) => void;
  onUploaded: (url: string, key: string) => void;
};

/** One image field (poster or banner): checks the file, uploads it to R2 and shows a local preview. */
function ArtworkUpload({ label, noun, aspectClass, hint, scopeId, url, onBusyChange, onUploaded }: ArtworkUploadProps) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const previewUrl = useRef<string | null>(null);

  async function onFile(file: File): Promise<void> {
    setError(null);
    const check = checkPosterFile(file);
    if (!check.ok) {
      setError(noun === 'poster' ? check.message : check.message.replace('poster', 'banner'));
      return;
    }
    setBusy(true);
    onBusyChange(true);
    try {
      // Banners share the poster upload (same image rules and bucket), so the upload function needs no change.
      const ticket = await requestPosterUpload({ seriesId: scopeId, contentType: file.type, fileSize: file.size });
      await uploadPosterFile(ticket.uploadUrl, file);
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = URL.createObjectURL(file);
      setLocalPreview(previewUrl.current);
      onUploaded(ticket.publicUrl, ticket.key);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `The ${noun} upload failed`);
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  const src = localPreview ?? url;
  return (
    <div>
      <p className="mb-1 text-sm font-bold">{label}</p>
      {src ? (
        <img key={src} src={src} alt={`Series ${noun}`} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className={`mb-2 ${aspectClass} w-full rounded-lg border-2 border-line object-cover`} />
      ) : null}
      <DropZone
        title={noun === 'poster' ? 'Drop 9:16 poster' : 'Drop 16:9 banner'}
        hint={hint}
        buttonLabel={src ? `Replace ${noun}` : `Choose ${noun}`}
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onFile={(file) => void onFile(file)}
      />
      {busy ? <p className="mt-1 text-sm">Uploading {noun}…</p> : null}
      {error ? (
        <p role="alert" className="mt-1 text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
