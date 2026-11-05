import { useMemo, useRef, useState } from 'react';

import { requestPosterUpload, uploadPosterFile } from '../../lib/uploads';
import { capitalise, freeLabel } from '../../lib/format';
import {
  checkPosterFile,
  GENRES,
  HERO_SLOTS,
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
  otherSeries: readonly { id: string; title: string; hero_position: number | null }[];
  saving: boolean;
  saveError: string | null;
  onSave: (values: SeriesFormValues) => void;
  onCancel: () => void;
};

const FIELD = 'mt-1 w-full rounded-lg border-2 border-black px-3 py-1.5';

function options(list: readonly string[], current: string): string[] {
  return current !== '' && !list.includes(current) ? [...list, current] : [...list];
}

/** Wireframe p.3. Free-episode stepper is the only place free access is set. */
export function SeriesDetailsForm({ saved, posterScopeId, otherSeries, saving, saveError, onSave, onCancel }: Props) {
  const [values, setValues] = useState<SeriesFormValues>(saved);
  const [tagsText, setTagsText] = useState(saved.tags.join(', '));
  const [castText, setCastText] = useState(saved.cast_members.join(', '));
  const [posterError, setPosterError] = useState<string | null>(null);
  const [posterBusy, setPosterBusy] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const previewUrl = useRef<string | null>(null);

  const current = useMemo<SeriesFormValues>(
    () => ({ ...values, tags: parseList(tagsText), cast_members: parseList(castText) }),
    [values, tagsText, castText],
  );
  const errors = useMemo(() => validateSeriesForm(current, otherSeries.filter((o) => o.id !== posterScopeId)), [current, otherSeries, posterScopeId]);
  const dirty = isDirty(saved, current);
  const set = <K extends keyof SeriesFormValues>(key: K, value: SeriesFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  async function onPoster(file: File): Promise<void> {
    setPosterError(null);
    const check = checkPosterFile(file);
    if (!check.ok) {
      setPosterError(check.message);
      return;
    }
    setPosterBusy(true);
    try {
      const ticket = await requestPosterUpload({ seriesId: posterScopeId, contentType: file.type, fileSize: file.size });
      await uploadPosterFile(ticket.uploadUrl, file);
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = URL.createObjectURL(file);
      setLocalPreview(previewUrl.current);
      setValues((v) => ({ ...v, poster_url: ticket.publicUrl, poster_r2_key: ticket.key }));
    } catch (error) {
      setPosterError(error instanceof Error ? error.message : 'The poster upload failed');
    } finally {
      setPosterBusy(false);
    }
  }

  const posterSrc = localPreview ?? current.poster_url;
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
          <div>
            <p className="mb-1 text-sm font-bold">Poster</p>
            {posterSrc ? (
              <img src={posterSrc} alt="Series poster" className="mb-2 aspect-[9/16] w-full rounded-lg border-2 border-black object-cover" />
            ) : null}
            <DropZone
              title="Drop 9:16 poster"
              hint="JPG, PNG or WebP · up to 2 MB"
              buttonLabel={posterSrc ? 'Replace poster' : 'Choose poster'}
              accept="image/jpeg,image/png,image/webp"
              disabled={posterBusy}
              onFile={(file) => void onPoster(file)}
            />
            {posterBusy ? <p className="mt-1 text-sm">Uploading poster…</p> : null}
            {posterError ? (
              <p role="alert" className="mt-1 text-sm font-semibold text-red-800">
                {posterError}
              </p>
            ) : null}
          </div>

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
                className="h-8 w-8 rounded-lg border-2 border-black font-bold enabled:hover:bg-neutral-100 disabled:opacity-30"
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
                className="h-8 w-8 rounded-lg border-2 border-black font-bold hover:bg-neutral-100"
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
              value={values.planned_episodes}
              onChange={(e) => set('planned_episodes', e.target.value === '' ? 0 : Number(e.target.value))}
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

          <fieldset className="col-span-2 rounded-lg border-2 border-black p-4">
            <legend className="px-1 text-sm font-bold">Home placement</legend>
            <p className="text-sm">Show in the Home hero banner — up to {HERO_SLOTS} series rotate in the hero.</p>
            <div className="mt-3 grid grid-cols-2 gap-6">
              <div>
                <label htmlFor="s-hero" className="text-sm font-bold">
                  Banner position
                </label>
                <select
                  id="s-hero"
                  value={values.hero_position === null ? '' : String(values.hero_position)}
                  onChange={(e) => set('hero_position', e.target.value === '' ? null : Number(e.target.value))}
                  aria-invalid={Boolean(errors.hero_position)}
                  className={FIELD}
                >
                  <option value="">Not in banner</option>
                  {Array.from({ length: HERO_SLOTS }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                {errors.hero_position ? <p role="alert" className="mt-1 text-sm font-semibold text-red-800">{errors.hero_position}</p> : null}
              </div>
              <div>
                <label htmlFor="s-trending" className="text-sm font-bold">
                  Trending rank
                </label>
                <input
                  id="s-trending"
                  type="number"
                  min={1}
                  value={values.trending_rank ?? ''}
                  placeholder="Not ranked"
                  onChange={(e) => set('trending_rank', e.target.value === '' ? null : Number(e.target.value))}
                  aria-invalid={Boolean(errors.trending_rank)}
                  className={FIELD}
                />
                {errors.trending_rank ? <p role="alert" className="mt-1 text-sm font-semibold text-red-800">{errors.trending_rank}</p> : null}
              </div>
            </div>
            <p className="mt-3 text-xs text-neutral-600">
              The only functional Home-merchandising control in this demo — the full “Home rails &amp; banners” page is Coming soon.
            </p>
          </fieldset>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t-2 border-black pt-4">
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
          <button type="button" onClick={onCancel} className="rounded-lg border-2 border-black px-4 py-2 text-sm font-semibold hover:bg-neutral-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || posterBusy || hasErrors(errors) || !dirty}
            className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-neutral-800 disabled:opacity-40"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
}
