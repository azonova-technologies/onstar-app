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
  /** Length of the app's playable run from EP 1. Optional so callers without it keep working. */
  playable?: number;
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
  if (c.status === 'live' && c.playable !== undefined && c.added > 0) {
    if (c.playable === 0) warnings.push({ text: 'Not shown in the app: EP 1 isn’t playable', tone: 'red' });
    else if (c.live > c.playable) warnings.push({ text: `App shows EP 1–${c.playable} only`, tone: 'amber' });
  }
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

// --- Series editor display strings -------------------------------------------------------------

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** "HH:mm" in IST, for "Processing · started 18:43". */
export function formatClock(value: string | Date): string {
  return format(new TZDate(new Date(value), ADMIN_TIME_ZONE), 'HH:mm');
}

export function formatDuration(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

export type VideoPillStatus = 'uploading' | 'processing' | 'ready' | 'failed';

/** Text of the Video pill. `progress` is 0–100 for an upload running in this browser, otherwise null. */
export function videoPillLabel(status: VideoPillStatus, progress: number | null): string {
  switch (status) {
    case 'ready':
      return 'Ready';
    case 'processing':
      return 'Processing';
    case 'failed':
      return 'Failed';
    case 'uploading':
      return progress === null ? 'Uploading' : `Uploading ${Math.round(progress)}%`;
  }
}

/** Plural-aware "EP 3, EP 4" style label for a position. */
export function epLabel(position: number): string {
  return `EP ${position}`;
}

/** Stat card "Videos ready": "6 of 9". */
export function videosReadyLine(ready: number, total: number): string {
  return `${ready} of ${total}`;
}

/** Stat card "Needs attention": "1 processing · 1 failed · 1 uploading", or "None". */
export function needsAttentionLine(c: { processing: number; failed: number; uploading: number }): string {
  const parts = [
    c.processing > 0 ? `${c.processing} processing` : null,
    c.failed > 0 ? `${c.failed} failed` : null,
    c.uploading > 0 ? `${c.uploading} uploading` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : 'None';
}

/** Caption above the table: "App shows EP 1–5" / "App shows EP 1" / "App shows no episodes yet". */
export function appShowsLine(count: number): string {
  if (count <= 0) return 'App shows no episodes yet';
  return count === 1 ? 'App shows EP 1' : `App shows EP 1–${count}`;
}

/** The playable run only counts once the series itself is live; a draft or unpublished series shows nothing. */
export function appShowsCaption(count: number, status: SeriesStatus | null): string {
  if (status === 'live') return appShowsLine(count);
  if (status === null) return 'Not in app — series isn’t live';
  return status === 'draft' ? 'Not in app — series is a draft' : 'Not in app — series is unpublished';
}

/** Access readout in the episode panel. */
export function accessReadout(access: 'free' | 'locked', freeEpisodeCount: number): string {
  return access === 'free'
    ? `Free — this series makes EP 1–${freeEpisodeCount} free.`
    : freeEpisodeCount <= 0
      ? 'Locked — this series has no free episodes.'
      : `Locked — this series makes EP 1–${freeEpisodeCount} free.`;
}

// ---- Support tickets -------------------------------------------------------------------------------

/**
 * "+91 98XXX XX210" for an Indian number (`+919810000210`). Other numbers keep the first 4 and last 3
 * digits with X between. Anything that is not `+` and digits is returned unchanged.
 */
export function maskPhone(phone: string): string {
  const match = /^\+(\d{7,15})$/.exec(phone);
  if (!match) return phone;
  const digits = match[1] ?? '';
  if (digits.length === 12 && digits.startsWith('91')) {
    const national = digits.slice(2);
    return `+91 ${national.slice(0, 2)}XXX XX${national.slice(7)}`;
  }
  return `+${digits.slice(0, 4)}${'X'.repeat(digits.length - 7)}${digits.slice(-3)}`;
}

/** "vi***@example.com": the first two characters of the name (one when it is short) and the domain. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return email;
  const name = email.slice(0, at);
  return `${name.slice(0, name.length <= 2 ? 1 : 2)}***${email.slice(at)}`;
}

/**
 * Tickets UPDATED column: "6 min ago", "2 h ago" (under a day), then by IST calendar day: "Yesterday",
 * "2 days ago" … "6 days ago", and "d MMM" from a week on. A time in the future reads as "1 min ago".
 */
export function formatRelative(value: string | Date, now: Date = new Date()): string {
  const then = new Date(value);
  const minutes = Math.floor((now.getTime() - then.getTime()) / MS_PER_MINUTE);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;
  const thenIst = new TZDate(then, ADMIN_TIME_ZONE);
  const days = differenceInCalendarDays(new TZDate(now, ADMIN_TIME_ZONE), thenIst);
  if (days <= 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return format(thenIst, 'd MMM');
}

/** "Opened Nov 4, 21:03 · via in-app Feedback" (IST). */
export function openedLine(createdAt: string | Date): string {
  return `Opened ${format(new TZDate(new Date(createdAt), ADMIN_TIME_ZONE), 'MMM d, HH:mm')} · via in-app Feedback`;
}

export function ticketsHeaderLine(total: number, open: number): string {
  return `${total} total · ${open} open`;
}

export function ticketStatusLabel(status: 'new' | 'open' | 'resolved'): string {
  return capitalise(status);
}

/** "See 1 other ticket from this number" / "See 3 other tickets from this email"; '' when there are none. */
export function otherTicketsLine(count: number, via: 'phone' | 'email'): string {
  if (count <= 0) return '';
  return `See ${count} other ticket${count === 1 ? '' : 's'} from this ${via === 'phone' ? 'number' : 'email'}`;
}

/** The sidebar badge: nothing at 0, and 99+ above 99. */
export function badgeLabel(count: number): string {
  if (count <= 0) return '';
  return count > 99 ? '99+' : String(count);
}

/** "+91 98100 00210" for an Indian number; other numbers are shown as stored. */
export function formatPhone(phone: string): string {
  const match = /^\+91([6-9]\d{9})$/.exec(phone);
  const national = match?.[1];
  return national ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : phone;
}
