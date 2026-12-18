import { describe, expect, it } from 'vitest';

import { headerCounts, matchesQuery, sortRows, visibleRows, type OverviewRow } from './series-rules';

function row(overrides: Partial<OverviewRow>): OverviewRow {
  return {
    id: 'x',
    title: 'X',
    genre: 'romance',
    language: 'hindi',
    status: 'live',
    run_status: 'ongoing',
    planned_episodes: 10,
    free_episode_count: 4,
    hero_position: null,
    trending_rank: null,
    poster_url: null,
    tags: [],
    live: 0,
    ready: 0,
    processing: 0,
    uploading: 0,
    failed: 0,
    added: 0,
    held_back: 0,
    poster_missing: false,
    needs_attention: false,
    playable: 0,
    updated_at: '2026-11-01T00:00:00Z',
    ...overrides,
  };
}

const rows = [
  row({ id: 'a', title: 'Alpha', status: 'unpublished', updated_at: '2026-10-20T00:00:00Z' }),
  row({ id: 'b', title: 'Bravo', status: 'draft', needs_attention: true, tags: ['Crime'] }),
  row({ id: 'c', title: 'Charlie', status: 'live', hero_position: 2 }),
  row({ id: 'd', title: 'Delta', status: 'live', hero_position: 1 }),
  row({ id: 'e', title: 'Echo', status: 'live', hero_position: null, updated_at: '2026-11-03T00:00:00Z' }),
  row({ id: 'f', title: 'Foxtrot', status: 'live', hero_position: null, updated_at: '2026-11-04T00:00:00Z' }),
];

describe('sortRows', () => {
  it('orders by status, then hero position (empty last), then newest update', () => {
    expect(sortRows(rows).map((r) => r.id)).toEqual(['d', 'c', 'f', 'e', 'b', 'a']);
  });
});

describe('visibleRows', () => {
  it('All includes unpublished', () => {
    expect(visibleRows(rows, 'all', '')).toHaveLength(6);
  });
  it('Live and Draft exclude unpublished', () => {
    expect(visibleRows(rows, 'live', '').map((r) => r.id)).toEqual(['d', 'c', 'f', 'e']);
    expect(visibleRows(rows, 'draft', '').map((r) => r.id)).toEqual(['b']);
  });
  it('Needs attention follows the view flag', () => {
    expect(visibleRows(rows, 'attention', '').map((r) => r.id)).toEqual(['b']);
  });
  it('search matches title or tag, ignoring case, and combines with the filter', () => {
    expect(visibleRows(rows, 'all', 'CRIME').map((r) => r.id)).toEqual(['b']);
    expect(visibleRows(rows, 'all', 'ech').map((r) => r.id)).toEqual(['e']);
    expect(visibleRows(rows, 'live', 'crime')).toEqual([]);
  });
  it('an empty or blank query matches everything', () => {
    expect(matchesQuery(rows[0] as OverviewRow, '   ')).toBe(true);
  });
});

describe('headerCounts', () => {
  it('counts all series and live series', () => {
    expect(headerCounts(rows)).toEqual({ total: 6, live: 4 });
  });
});
