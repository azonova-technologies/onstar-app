import { TZDate } from '@date-fns/tz';
import { differenceInCalendarDays, format } from 'date-fns';

/** All admin times are shown in Indian Standard Time. */
export const ADMIN_TIME_ZONE = 'Asia/Kolkata';

export type RunStatus = 'ongoing' | 'completed';
export type SeriesStatus = 'live' | 'draft' | 'unpublished';

/** The counts the episode lines need; a subset of one `admin_series_overview` row. */
export type EpisodeCounts = {
  status: SeriesStatus;
  run_status: RunStatus;
  planned_episodes: number;
  live: number;
  ready: number;
  processing: number;
  uploading: number;
  failed: number;
  added: number;
  held_back: number;
  poster_missing: boolean;
};

const MS_PER_MINUTE = 60_000;

/**
 * UPDATED column: under 60 min "N min ago"; the same IST day "Today, HH:mm"; the day before "Yesterday";
 * anything older "d MMM". A time in the future (clock skew) reads as "1 min ago".
 */
export function formatUpdated(updatedAt: string | Date, now: Date = new Date()): string {
  const then = new Date(updatedAt);
  const minutes = Math.floor((now.getTime() - then.getTime()) / MS_PER_MINUTE);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  const thenIst = new TZDate(then, ADMIN_TIME_ZONE);
  const nowIst = new TZDate(now, ADMIN_TIME_ZONE);
  const days = differenceInCalendarDays(nowIst, thenIst);
  if (days <= 0) return `Today, ${format(thenIst, 'HH:mm')}`;
  if (days === 1) return 'Yesterday';
  return format(thenIst, 'd MMM');
}

export function capitalise(value: string | null | undefined): string {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function runStatusLabel(runStatus: RunStatus): string {
  return runStatus === 'completed' ? 'Completed' : 'Ongoing';
}

/** Second line under the title: "Romance · Hindi · Ongoing". Stored ids are lowercase. */
export function seriesSubLine(genre: string | null, language: string | null, runStatus: RunStatus): string {
  return [capitalise(genre), capitalise(language), runStatusLabel(runStatus)].filter(Boolean).join(' · ');
}

/** Main line of the EPISODES column. */
export function episodesMainLine(c: EpisodeCounts): string {
  switch (c.status) {
    case 'live':
      return c.run_status === 'ongoing'
        ? `${c.live} live of ${c.planned_episodes} planned`
        : `${c.live} live of ${c.added}`;
    case 'draft':
      return c.added === 0 ? '0 ready · no episodes yet' : `${c.ready} ready of ${c.added} added`;
    case 'unpublished':
      return `${c.ready} ready of ${c.added}`;
  }
}

export type EpisodeWarning = { text: string; tone: 'red' | 'amber' };

/** Warning lines under the main line, in display order. Zero parts are omitted. */
export function episodeWarnings(c: EpisodeCounts): EpisodeWarning[] {
  const warnings: EpisodeWarning[] = [];
  if (c.failed > 0) warnings.push({ text: `${c.failed} failed upload${c.failed === 1 ? '' : 's'}`, tone: 'red' });
  const inFlight = [
    c.processing > 0 ? `${c.processing} processing` : null,
    c.uploading > 0 ? `${c.uploading} uploading` : null,
  ].filter((part): part is string => part !== null);
  if (inFlight.length > 0) warnings.push({ text: inFlight.join(' · '), tone: 'amber' });
  if (c.poster_missing) warnings.push({ text: 'Poster missing', tone: 'amber' });
  if (c.held_back > 0) warnings.push({ text: `${c.held_back} held back`, tone: 'amber' });
  return warnings;
}

export function freeLabel(freeEpisodeCount: number): string {
  return freeEpisodeCount <= 0 ? 'None' : `EP 1–${freeEpisodeCount}`;
}

export function heroLabel(heroPosition: number | null): { filled: boolean; text: string } {
  return heroPosition === null ? { filled: false, text: '☆' } : { filled: true, text: `★ #${heroPosition}` };
}

export function initials(name: string): string {
  const parts = name
    .trim()
    .split(/[\s@._-]+/)
    .filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase());
  return letters.join('') || '?';
}
