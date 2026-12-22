import type { Tables } from '../../types/database';

/**
 * Every business rule of the series editor lives here (display strings live in `lib/format.ts`).
 * Components only render what these functions return. Same split as `series-list/series-rules.ts`.
 */

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export type EditorEpisode = {
  id: string;
  series_id: string;
  position: number;
  title: string | null;
  cliffhanger: string | null;
  video_status: VideoStatus;
  error_reason: string | null;
  duration_seconds: number | null;
  thumbnail_url: string | null;
  stream_uid: string | null;
  is_published: boolean;
  upload_started_at: string | null;
  /** A replacement video still uploading/processing; the live video above is untouched until it is ready. */
  pending_stream_uid: string | null;
  pending_upload_started_at: string | null;
  updated_at: string;
};

export const MAX_EPISODE_SECONDS = 300;
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
export const MAX_POSTER_BYTES = 2 * 1024 * 1024;
export const STUCK_UPLOAD_MS = 2 * 60 * 60 * 1000;
/** Featured banner capacity. Keep in step with `series_hero_position_check` in the database. */
export const HERO_SLOTS = 20;

function isVideoStatus(value: string): value is VideoStatus {
  return value === 'uploading' || value === 'processing' || value === 'ready' || value === 'failed';
}

/** Null for a row the editor cannot show safely (unknown status). */
export function toEditorEpisode(raw: Tables<'episodes'>): EditorEpisode | null {
  if (!isVideoStatus(raw.video_status)) return null;
  return {
    id: raw.id,
    series_id: raw.series_id,
    position: raw.position,
    title: raw.title,
    cliffhanger: raw.cliffhanger,
    video_status: raw.video_status,
    error_reason: raw.error_reason,
    duration_seconds: raw.duration_seconds,
    thumbnail_url: raw.thumbnail_url,
    stream_uid: raw.stream_uid,
    is_published: raw.is_published,
    upload_started_at: raw.upload_started_at,
    pending_stream_uid: raw.pending_stream_uid,
    pending_upload_started_at: raw.pending_upload_started_at,
    updated_at: raw.updated_at,
  };
}

export function sortByPosition<T extends { position: number }>(episodes: readonly T[]): T[] {
  return [...episodes].sort((a, b) => a.position - b.position);
}

/** An upload still "uploading" two hours after it started counts as failed (the database sweep persists this). */
export function effectiveVideoStatus(episode: EditorEpisode, now: Date): VideoStatus {
  if (
    episode.video_status === 'uploading' &&
    episode.upload_started_at !== null &&
    now.getTime() - new Date(episode.upload_started_at).getTime() > STUCK_UPLOAD_MS
  ) {
    return 'failed';
  }
  return episode.video_status;
}

/**
 * A replacement is pending while its uid is set and younger than 2 hours. Older ones are abandoned (closed tab):
 * the database sweep clears them, and meanwhile the editor no longer blocks Replace. The live status is unaffected.
 */
export function hasPendingReplacement(episode: EditorEpisode, now: Date): boolean {
  if (episode.pending_stream_uid === null || episode.pending_upload_started_at === null) return false;
  return now.getTime() - new Date(episode.pending_upload_started_at).getTime() <= STUCK_UPLOAD_MS;
}

/** Confirm text before replacing the video of a live episode. */
export function replaceConfirmMessage(): string {
  return 'This episode is live. The current video stays live until the new video is ready, then it is swapped in automatically. If the upload fails or is abandoned, the current video is kept. Continue?';
}

/** "Ready" means playable: video ready AND a Stream video — the same gate as the view's `first_gap`. */
export function isReady(episode: EditorEpisode, now: Date): boolean {
  return effectiveVideoStatus(episode, now) === 'ready' && episode.stream_uid !== null;
}

/** Access follows the series-level free count only; nothing is stored per episode. Position is 1-based. */
export function accessFor(position: number, freeEpisodeCount: number): 'free' | 'locked' {
  return position <= freeEpisodeCount ? 'free' : 'locked';
}

export type InApp =
  | { state: 'live' }
  | { state: 'draft' }
  | { state: 'held_back'; waitsForPosition: number };

/**
 * The first episode (by position) whose video is not ready blocks every later ready episode.
 * Same rule as the `held_back` column of `admin_series_overview`; derived, never stored.
 */
export function firstBlockingPosition(episodes: readonly EditorEpisode[], now: Date): number | null {
  const blocking = sortByPosition(episodes).find((episode) => !isReady(episode, now));
  return blocking ? blocking.position : null;
}

export function inAppState(episode: EditorEpisode, episodes: readonly EditorEpisode[], now: Date): InApp {
  if (!isReady(episode, now)) return { state: 'draft' };
  const blocking = firstBlockingPosition(episodes, now);
  if (blocking !== null && episode.position > blocking) return { state: 'held_back', waitsForPosition: blocking };
  return episode.is_published ? { state: 'live' } : { state: 'draft' };
}

/**
 * The table caption "App shows EP 1–N": unbroken run from EP 1 of published+ready episodes that have a
 * Stream video. Same gate as the consumer app (`playableRun`). Returns 0 when the app shows nothing.
 */
export function appShowsCount(episodes: readonly EditorEpisode[], now: Date): number {
  let count = 0;
  for (const episode of sortByPosition(episodes)) {
    if (episode.is_published && isReady(episode, now) && episode.stream_uid) count += 1;
    else break;
  }
  return count;
}

/** Episodes that publishing the series also publishes: the unbroken ready run from EP 1 that is still draft. */
export function episodesToPublishWithSeries(episodes: readonly EditorEpisode[], now: Date): EditorEpisode[] {
  const run: EditorEpisode[] = [];
  for (const episode of sortByPosition(episodes)) {
    if (!isReady(episode, now)) break;
    if (!episode.is_published) run.push(episode);
  }
  return run;
}

export function canPublishEpisode(episode: EditorEpisode, now: Date): boolean {
  return isReady(episode, now);
}

/** Stat cards: counts by effective video status. */
export function episodeCounts(episodes: readonly EditorEpisode[], now: Date) {
  const counts = { total: episodes.length, ready: 0, processing: 0, uploading: 0, failed: 0 };
  for (const episode of episodes) counts[effectiveVideoStatus(episode, now)] += 1;
  return counts;
}

// --- Row menu (wireframe p.5 #12) ---------------------------------------------------------

export type RowAction = 'retry' | 'replace' | 'preview' | 'unpublish' | 'delete';
export type RowMenuItem = { action: RowAction; label: string; disabled: boolean; hint?: string };

/** Live vs Draft menus. `canPreview` is false when the Stream customer code is not configured. */
export function rowMenu(episode: EditorEpisode, now: Date, canPreview: boolean, uploadInFlight = false): RowMenuItem[] {
  const replacing = hasPendingReplacement(episode, now);
  const videoAction = (action: 'retry' | 'replace', label: string): RowMenuItem => {
    const hint = uploadInFlight ? 'Upload in progress' : replacing ? 'Replacement in progress' : undefined;
    return { action, label, disabled: hint !== undefined, ...(hint ? { hint } : {}) };
  };
  if (episode.is_published) {
    return [
      videoAction('replace', 'Replace video'),
      {
        action: 'preview',
        label: 'Preview episode',
        disabled: !canPreview || episode.stream_uid === null,
        ...(canPreview ? {} : { hint: 'Preview needs VITE_STREAM_CUSTOMER_CODE' }),
      },
      { action: 'unpublish', label: 'Unpublish', disabled: false },
      { action: 'delete', label: 'Delete', disabled: true, hint: 'Unpublish first' },
    ];
  }
  const items: RowMenuItem[] = [];
  if (effectiveVideoStatus(episode, now) === 'failed') items.push(videoAction('retry', 'Retry upload'));
  items.push(videoAction('replace', 'Replace video'));
  items.push({ action: 'delete', label: 'Delete draft', disabled: false });
  return items;
}

// --- Reorder ---------------------------------------------------------------------------------

/** New id order after moving the episode at `index` by `delta` (-1 up, +1 down). Null when it cannot move. */
export function moveEpisode(orderedIds: readonly string[], index: number, delta: -1 | 1): string[] | null {
  const target = index + delta;
  if (index < 0 || index >= orderedIds.length || target < 0 || target >= orderedIds.length) return null;
  const next = [...orderedIds];
  const moved = next[index];
  const swapped = next[target];
  if (moved === undefined || swapped === undefined) return null;
  next[index] = swapped;
  next[target] = moved;
  return next;
}

/** Moves one id to a new index (drag and drop). */
export function moveEpisodeTo(orderedIds: readonly string[], fromIndex: number, toIndex: number): string[] | null {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= orderedIds.length || toIndex >= orderedIds.length) {
    return null;
  }
  const next = [...orderedIds];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) return null;
  next.splice(toIndex, 0, moved);
  return next;
}

// --- Publish series checklist (wireframe p.2 bottom bar) -----------------------------------

export type SeriesForChecklist = {
  poster_url: string | null;
  hook: string | null;
  synopsis: string | null;
  genre: string | null;
  language: string | null;
};

export type ChecklistItem = { key: 'poster' | 'copy' | 'genre_language' | 'ep1'; label: string; ok: boolean };
export type Checklist = { items: ChecklistItem[]; heldBackWarning: string | null; canPublish: boolean };

function filled(value: string | null | undefined): boolean {
  return (value ?? '').trim() !== '';
}

export function publishChecklist(series: SeriesForChecklist, episodes: readonly EditorEpisode[], now: Date): Checklist {
  const first = sortByPosition(episodes)[0];
  const items: ChecklistItem[] = [
    { key: 'poster', label: 'Poster', ok: filled(series.poster_url) },
    { key: 'copy', label: 'Hook & synopsis', ok: filled(series.hook) && filled(series.synopsis) },
    { key: 'genre_language', label: 'Genre & language', ok: filled(series.genre) && filled(series.language) },
    { key: 'ep1', label: 'EP 1 ready', ok: first !== undefined && first.position === 1 && isReady(first, now) },
  ];
  const blocking = firstBlockingPosition(episodes, now);
  const held =
    blocking === null ? [] : sortByPosition(episodes).filter((e) => e.position > blocking && isReady(e, now));
  const heldBackWarning =
    blocking !== null && held.length > 0
      ? `${held.map((e) => `EP ${e.position}`).join(', ')} held back until EP ${blocking} is ready`
      : null;
  return { items, heldBackWarning, canPublish: items.every((item) => item.ok) };
}

// --- Series form -----------------------------------------------------------------------------

export type SeriesFormValues = {
  title: string;
  hook: string;
  synopsis: string;
  genre: string;
  language: string;
  run_status: 'ongoing' | 'completed';
  planned_episodes: number;
  tags: string[];
  cast_members: string[];
  free_episode_count: number;
  hero_position: number | null;
  trending_rank: number | null;
  poster_url: string | null;
  poster_r2_key: string | null;
  banner_url: string | null;
  banner_r2_key: string | null;
};

export const EMPTY_SERIES_FORM: SeriesFormValues = {
  title: '',
  hook: '',
  synopsis: '',
  genre: '',
  language: '',
  run_status: 'ongoing',
  planned_episodes: 0,
  tags: [],
  cast_members: [],
  free_episode_count: 4,
  hero_position: null,
  trending_rank: null,
  poster_url: null,
  poster_r2_key: null,
  banner_url: null,
  banner_r2_key: null,
};

export const GENRES = ['romance', 'revenge', 'thriller', 'comedy', 'crime', 'historical', 'drama', 'fantasy'] as const;
export const LANGUAGES = ['hindi', 'english', 'tamil', 'telugu', 'bengali', 'kannada', 'malayalam', 'marathi'] as const;

export function toFormValues(series: Tables<'series'>): SeriesFormValues {
  return {
    title: series.title,
    hook: series.hook ?? '',
    synopsis: series.synopsis ?? '',
    genre: series.genre ?? '',
    language: series.language ?? '',
    run_status: series.run_status === 'completed' ? 'completed' : 'ongoing',
    planned_episodes: series.planned_episodes,
    tags: series.tags,
    cast_members: series.cast_members,
    free_episode_count: series.free_episode_count,
    hero_position: series.hero_position,
    trending_rank: series.trending_rank,
    poster_url: series.poster_url,
    poster_r2_key: series.poster_r2_key,
    banner_url: series.banner_url,
    banner_r2_key: series.banner_r2_key,
  };
}

function normalise(values: SeriesFormValues): string {
  return JSON.stringify({
    ...values,
    title: values.title.trim(),
    hook: values.hook.trim(),
    synopsis: values.synopsis.trim(),
    tags: values.tags.map((t) => t.trim()).filter(Boolean),
    cast_members: values.cast_members.map((t) => t.trim()).filter(Boolean),
  });
}

/** Drives the "Unsaved changes" dot. */
export function isDirty(saved: SeriesFormValues, current: SeriesFormValues): boolean {
  return normalise(saved) !== normalise(current);
}

/** Splits comma separated input ("CEO, contract marriage") into trimmed, de-duplicated, non-empty items. */
export function parseList(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of input.split(',')) {
    const item = piece.trim();
    const key = item.toLowerCase();
    if (item !== '' && !seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

export type FormErrors = Partial<Record<'title' | 'planned_episodes' | 'free_episode_count', string>>;

/** Featured position and trending rank are set on the Home rails & banners page (`placement-rules`). */
export function validateSeriesForm(values: SeriesFormValues): FormErrors {
  const errors: FormErrors = {};
  if (values.title.trim() === '') errors.title = 'Enter a title';
  if (!Number.isInteger(values.planned_episodes) || values.planned_episodes < 0) {
    errors.planned_episodes = 'Enter 0 or more';
  }
  if (!Number.isInteger(values.free_episode_count) || values.free_episode_count < 0) {
    errors.free_episode_count = 'Enter 0 or more';
  } else if (values.planned_episodes > 0 && values.free_episode_count > values.planned_episodes) {
    errors.free_episode_count = 'More than the planned episodes';
  }
  return errors;
}

export function hasErrors(errors: FormErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** URL-safe series id from a title, made unique against existing ids ("title", "title-2", …). */
export function makeSeriesId(title: string, existingIds: readonly string[]): string {
  const base =
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/\p{M}+/gu, '') // accents: "résumé" -> "resume", not "re-sume"
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60)
      .replace(/-$/, '') || 'series';
  const taken = new Set(existingIds);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

// --- File validation (client side, before an upload URL is requested) --------------------

export type FileCheck = { ok: true } | { ok: false; message: string };

const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
const POSTER_TYPE_LIST = ['image/jpeg', 'image/png', 'image/webp'];

export function isVideoFileType(file: { name: string; type: string }): boolean {
  const extension = file.name.toLowerCase().split('.').pop() ?? '';
  return VIDEO_TYPES.includes(file.type) || ((file.type === '' || file.type === 'application/octet-stream') && (extension === 'mp4' || extension === 'mov'));
}

export function checkPosterFile(file: { type: string; size: number }): FileCheck {
  if (!POSTER_TYPE_LIST.includes(file.type)) return { ok: false, message: 'Use a JPG, PNG or WebP image.' };
  if (file.size > MAX_POSTER_BYTES) return { ok: false, message: 'The poster is over 2 MB. Use a smaller image.' };
  return { ok: true };
}

export type VideoMeta = { width: number; height: number; durationSeconds: number };

/** Basic type/size check, before reading metadata. */
export function checkVideoFile(file: { name: string; type: string; size: number }): FileCheck {
  if (!isVideoFileType(file)) return { ok: false, message: 'Use an MP4 or MOV video.' };
  if (file.size > MAX_VIDEO_BYTES) return { ok: false, message: 'The video is over 200 MB. Compress it and upload again.' };
  return { ok: true };
}

function minutesSeconds(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

/** 9:16 portrait within a small tolerance, and up to 5 minutes. */
export function checkVideoMeta(meta: VideoMeta): FileCheck {
  if (!Number.isFinite(meta.durationSeconds) || meta.durationSeconds <= 0) {
    return { ok: false, message: 'The video length could not be read. Re-export it as MP4 (H.264) and upload again.' };
  }
  if (meta.height <= meta.width || Math.abs(meta.width / meta.height - 9 / 16) > 0.03) {
    return { ok: false, message: 'The video is not 9:16 vertical. Re-export it in portrait and upload again.' };
  }
  if (meta.durationSeconds > MAX_EPISODE_SECONDS) {
    return {
      ok: false,
      message: `The video is ${minutesSeconds(meta.durationSeconds)} long. Episodes can be up to 5 min. Trim it and upload again.`,
    };
  }
  return { ok: true };
}

// --- Delete series (wireframe p.5 #13) -----------------------------------------------------

export function canDeleteSeries(status: string): boolean {
  return status !== 'live';
}

export function deleteConfirmMatches(typed: string, title: string): boolean {
  return typed.trim() === title.trim() && title.trim() !== '';
}

/** Next position for a newly added episode. */
export function nextPosition(episodes: readonly { position: number }[]): number {
  return episodes.reduce((max, e) => Math.max(max, e.position), 0) + 1;
}
