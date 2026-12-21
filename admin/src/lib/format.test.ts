import { describe, expect, it } from 'vitest';

import {
  accessReadout,
  appShowsCaption,
  appShowsLine,
  episodeWarnings,
  episodesMainLine,
  formatBytes,
  formatClock,
  formatDuration,
  formatPhone,
  formatRelative,
  formatUpdated,
  freeLabel,
  heroLabel,
  initials,
  maskEmail,
  maskPhone,
  openedLine,
  otherTicketsLine,
  badgeLabel,
  ticketsHeaderLine,
  needsAttentionLine,
  seriesSubLine,
  videoPillLabel,
  videosReadyLine,
  type EpisodeCounts,
} from './format';

const base: EpisodeCounts = {
  status: 'live',
  run_status: 'ongoing',
  planned_episodes: 60,
  live: 12,
  ready: 12,
  processing: 0,
  uploading: 0,
  failed: 0,
  added: 12,
  held_back: 0,
  poster_missing: false,
};

describe('episodesMainLine', () => {
  it('live + ongoing shows live of planned', () => {
    expect(episodesMainLine(base)).toBe('12 live of 60 planned');
  });
  it('live + completed shows live of added', () => {
    expect(episodesMainLine({ ...base, run_status: 'completed', planned_episodes: 12 })).toBe('12 live of 12');
  });
  it('draft shows ready of added', () => {
    expect(episodesMainLine({ ...base, status: 'draft', ready: 5, added: 7 })).toBe('5 ready of 7 added');
  });
  it('draft with no episodes', () => {
    expect(episodesMainLine({ ...base, status: 'draft', ready: 0, added: 0, live: 0 })).toBe('0 ready · no episodes yet');
  });
  it('unpublished shows ready of added', () => {
    expect(episodesMainLine({ ...base, status: 'unpublished', ready: 10, added: 10 })).toBe('10 ready of 10');
  });
});

describe('episodeWarnings', () => {
  it('has none when everything is fine', () => {
    expect(episodeWarnings(base)).toEqual([]);
  });
  it('warns when a live series is not (fully) shown in the app', () => {
    expect(episodeWarnings({ ...base, live: 12, playable: 12 })).toEqual([]);
    expect(episodeWarnings({ ...base, live: 12, playable: 5 })).toEqual([{ text: 'App shows EP 1–5 only', tone: 'amber' }]);
    expect(episodeWarnings({ ...base, live: 0, playable: 0 })[0]).toEqual({ text: 'Not shown in the app: EP 1 isn’t playable', tone: 'red' });
    expect(episodeWarnings({ ...base, status: 'draft', live: 0, playable: 0 })).toEqual([]);
  });
  it('pluralises failed uploads', () => {
    expect(episodeWarnings({ ...base, failed: 1 })).toEqual([{ text: '1 failed upload', tone: 'red' }]);
    expect(episodeWarnings({ ...base, failed: 2 })[0]?.text).toBe('2 failed uploads');
  });
  it('joins processing and uploading and omits zero parts', () => {
    expect(episodeWarnings({ ...base, processing: 1, uploading: 1 })[0]?.text).toBe('1 processing · 1 uploading');
    expect(episodeWarnings({ ...base, processing: 2 })[0]?.text).toBe('2 processing');
    expect(episodeWarnings({ ...base, uploading: 3 })[0]?.text).toBe('3 uploading');
  });
  it('lists poster missing and held back after the upload lines', () => {
    const texts = episodeWarnings({ ...base, failed: 1, processing: 1, poster_missing: true, held_back: 2 }).map(
      (w) => w.text,
    );
    expect(texts).toEqual(['1 failed upload', '1 processing', 'Poster missing', '2 held back']);
  });
});

describe('labels', () => {
  it('builds the sub-line', () => {
    expect(seriesSubLine('romance', 'hindi', 'ongoing')).toBe('Romance · Hindi · Ongoing');
    expect(seriesSubLine('comedy', 'english', 'completed')).toBe('Comedy · English · Completed');
  });
  it('builds the free range', () => {
    expect(freeLabel(4)).toBe('EP 1–4');
    expect(freeLabel(3)).toBe('EP 1–3');
  });
  it('builds the hero label', () => {
    expect(heroLabel(2)).toEqual({ filled: true, text: '★ #2' });
    expect(heroLabel(null)).toEqual({ filled: false, text: '☆' });
  });
  it('builds initials', () => {
    expect(initials('Preetham Kumar')).toBe('PK');
    expect(initials('preetham.techconsultant@okvevo.com')).toBe('PT');
    expect(initials('')).toBe('?');
  });
});

// Asia/Kolkata is UTC+05:30 all year (no daylight saving). "Midnight IST" = 18:30 UTC the day before.
describe('formatUpdated (Asia/Kolkata)', () => {
  const now = new Date('2026-11-05T10:00:00Z'); // 15:30 IST, Thursday 5 Nov

  it('under 60 minutes reads N min ago', () => {
    expect(formatUpdated('2026-11-05T09:56:00Z', now)).toBe('4 min ago');
    expect(formatUpdated('2026-11-05T09:01:00Z', now)).toBe('59 min ago');
  });
  it('under a minute, or in the future, reads 1 min ago', () => {
    expect(formatUpdated('2026-11-05T09:59:40Z', now)).toBe('1 min ago');
    expect(formatUpdated('2026-11-05T10:05:00Z', now)).toBe('1 min ago');
  });
  it('60 minutes or more on the same IST day reads Today, HH:mm in IST', () => {
    expect(formatUpdated('2026-11-05T09:00:00Z', now)).toBe('Today, 14:30');
    expect(formatUpdated('2026-11-05T00:00:00Z', now)).toBe('Today, 05:30');
  });
  it('the day before reads Yesterday', () => {
    expect(formatUpdated('2026-11-04T10:00:00Z', now)).toBe('Yesterday');
  });
  it('older reads d MMM', () => {
    expect(formatUpdated('2026-10-28T10:00:00Z', now)).toBe('28 Oct');
    expect(formatUpdated('2026-11-02T10:00:00Z', now)).toBe('2 Nov');
  });

  describe('around midnight IST', () => {
    it('00:10 IST: a change at 23:50 IST the night before is 20 min ago', () => {
      const justAfterMidnight = new Date('2026-11-04T18:40:00Z'); // 00:10 IST on 5 Nov
      expect(formatUpdated('2026-11-04T18:20:00Z', justAfterMidnight)).toBe('20 min ago');
    });
    it('00:10 IST: 22:00 IST the night before is Yesterday, not Today', () => {
      const justAfterMidnight = new Date('2026-11-04T18:40:00Z');
      expect(formatUpdated('2026-11-04T16:30:00Z', justAfterMidnight)).toBe('Yesterday');
    });
    it('23:59 IST: 00:01 IST the same day is Today, 00:01', () => {
      const lateNight = new Date('2026-11-05T18:29:00Z'); // 23:59 IST on 5 Nov
      expect(formatUpdated('2026-11-04T18:31:00Z', lateNight)).toBe('Today, 00:01');
    });
    it('UTC and IST days differ: 20:00 UTC on 4 Nov is already 5 Nov in IST', () => {
      const morningIst = new Date('2026-11-05T05:00:00Z'); // 10:30 IST on 5 Nov
      expect(formatUpdated('2026-11-04T20:00:00Z', morningIst)).toBe('Today, 01:30');
    });
    it('crosses a month boundary', () => {
      const firstOfMonth = new Date('2026-11-01T10:00:00Z');
      expect(formatUpdated('2026-10-31T10:00:00Z', firstOfMonth)).toBe('Yesterday');
      expect(formatUpdated('2026-10-30T10:00:00Z', firstOfMonth)).toBe('30 Oct');
    });
  });
});

describe('series editor strings', () => {
  it('formats sizes, clock, durations', () => {
    expect(formatBytes(52 * 1024 * 1024)).toBe('52 MB');
    expect(formatBytes(10)).toBe('1 KB');
    expect(formatClock('2026-11-05T13:13:00Z')).toBe('18:43');
    expect(formatDuration(372)).toBe('6:12');
  });
  it('labels the video pill', () => {
    expect(videoPillLabel('ready', null)).toBe('Ready');
    expect(videoPillLabel('processing', null)).toBe('Processing');
    expect(videoPillLabel('failed', null)).toBe('Failed');
    expect(videoPillLabel('uploading', 63.6)).toBe('Uploading 64%');
    expect(videoPillLabel('uploading', null)).toBe('Uploading');
  });
  it('writes the stat cards and caption', () => {
    expect(videosReadyLine(6, 9)).toBe('6 of 9');
    expect(needsAttentionLine({ processing: 1, failed: 1, uploading: 1 })).toBe('1 processing · 1 failed · 1 uploading');
    expect(needsAttentionLine({ processing: 0, failed: 0, uploading: 0 })).toBe('None');
    expect(appShowsLine(5)).toBe('App shows EP 1–5');
    expect(appShowsLine(1)).toBe('App shows EP 1');
    expect(appShowsLine(0)).toBe('App shows no episodes yet');
    expect(appShowsCaption(5, 'live')).toBe('App shows EP 1–5');
    expect(appShowsCaption(5, 'draft')).toBe('Not in app — series is a draft');
    expect(appShowsCaption(5, 'unpublished')).toBe('Not in app — series is unpublished');
    expect(appShowsCaption(5, null)).toBe('Not in app — series isn’t live');
    expect(accessReadout('locked', 4)).toBe('Locked — this series makes EP 1–4 free.');
    expect(accessReadout('free', 4)).toBe('Free — this series makes EP 1–4 free.');
    expect(accessReadout('locked', 0)).toBe('Locked — this series has no free episodes.');
  });
});

describe('support ticket strings', () => {
  const now = new Date('2026-11-06T10:00:00Z'); // 15:30 IST
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const MIN = 60_000;
  const HOUR = 60 * MIN;

  it('masks an Indian number like the wireframe', () => {
    expect(maskPhone('+919810000210')).toBe('+91 98XXX XX210');
    expect(maskPhone('+919700000884')).toBe('+91 97XXX XX884');
  });
  it('masks other numbers and leaves odd input alone', () => {
    expect(maskPhone('+442071234567')).toBe('+4420XXXXX567');
    expect(maskPhone('98100')).toBe('98100');
  });
  it('formats a full number for reading', () => {
    expect(formatPhone('+919810000210')).toBe('+91 98100 00210');
    expect(formatPhone('+442071234567')).toBe('+442071234567');
  });
  it('masks an email', () => {
    expect(maskEmail('viewer.one@example.com')).toBe('vi***@example.com');
    expect(maskEmail('a@x.com')).toBe('a***@x.com');
    expect(maskEmail('no-at-sign')).toBe('no-at-sign');
  });
  it('writes relative times', () => {
    expect(formatRelative(ago(6 * MIN), now)).toBe('6 min ago');
    expect(formatRelative(ago(10_000), now)).toBe('1 min ago');
    expect(formatRelative(new Date(now.getTime() + 5 * MIN), now)).toBe('1 min ago');
    expect(formatRelative(ago(2 * HOUR), now)).toBe('2 h ago');
    expect(formatRelative(ago(23 * HOUR + 50 * MIN), now)).toBe('23 h ago');
    expect(formatRelative(ago(30 * HOUR), now)).toBe('Yesterday');
    expect(formatRelative(ago(50 * HOUR), now)).toBe('2 days ago');
    expect(formatRelative(ago(3 * 24 * HOUR), now)).toBe('3 days ago');
    expect(formatRelative(ago(8 * 24 * HOUR), now)).toBe('29 Oct');
  });
  it('writes the opened line in IST', () => {
    expect(openedLine('2026-11-04T15:33:00Z')).toBe('Opened Nov 4, 21:03 · via in-app Feedback');
  });
  it('writes the header, the "other tickets" link and the badge', () => {
    expect(ticketsHeaderLine(8, 3)).toBe('8 total · 3 open');
    expect(otherTicketsLine(0, 'phone')).toBe('');
    expect(otherTicketsLine(1, 'phone')).toBe('See 1 other ticket from this number');
    expect(otherTicketsLine(3, 'email')).toBe('See 3 other tickets from this email');
    expect(badgeLabel(0)).toBe('');
    expect(badgeLabel(3)).toBe('3');
    expect(badgeLabel(100)).toBe('99+');
  });
});
