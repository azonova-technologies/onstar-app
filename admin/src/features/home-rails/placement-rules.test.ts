import { describe, expect, it } from 'vitest';

import {
    changedPlacements,
    placementWrites,
    sortPlacements,
    validatePlacements,
    type PlacementRow,
} from './placement-rules';

function row(
  id: string,
  hero_position: number | null,
  trending_rank: number | null = null,
  over: Partial<PlacementRow> = {},
): PlacementRow {
  return {
    id,
    title: id.toUpperCase(),
    status: 'live',
    poster_url: null,
    playable_episodes: 1,
    hero_position,
    trending_rank,
    ...over,
  };
}

const rows = [row('a', 2), row('b', 1, 3), row('c', null, 1), row('d', null)];

describe('home placement rules', () => {
  it('orders featured slots, then trending, then title', () => {
    expect(sortPlacements(rows).map((r) => r.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('accepts the saved values', () => {
    expect(validatePlacements(rows, {})).toEqual({});
  });

  it('flags two series in one featured slot, on both rows', () => {
    const errors = validatePlacements(rows, { c: { hero_position: 2 } });
    expect(errors.a?.hero_position).toContain('“C”');
    expect(errors.c?.hero_position).toContain('“A”');
    expect(errors.b).toBeUndefined();
  });

  it('allows a swap once both rows are edited', () => {
    expect(validatePlacements(rows, { a: { hero_position: 1 }, b: { hero_position: 2 } })).toEqual({});
  });

  it('rejects out-of-range slots and ranks', () => {
    expect(validatePlacements(rows, { d: { hero_position: 6 } })).toEqual({});
    expect(validatePlacements(rows, { d: { hero_position: 7 } }).d?.hero_position).toBe('Choose 1–6');
    expect(validatePlacements(rows, { d: { trending_rank: 0 } }).d?.trending_rank).toBeDefined();
    expect(validatePlacements(rows, { d: { trending_rank: 1.5 } }).d?.trending_rank).toBeDefined();
  });

  it('rejects featuring a draft or a series with nothing playable', () => {
    const draft = row('e', 4, null, { status: 'draft' });
    const empty = row('f', 5, null, { playable_episodes: 0 });
    expect(validatePlacements([...rows, draft], {}).e?.hero_position).toContain('live');
    expect(validatePlacements([...rows, empty], {}).f?.hero_position).toContain('playable');
  });

  it('lists only real changes', () => {
    expect(changedPlacements(rows, { a: { hero_position: 2 } })).toEqual([]);
    expect(changedPlacements(rows, { d: { trending_rank: 4 } })).toEqual([
      { id: 'd', before: { hero_position: null, trending_rank: null }, after: { hero_position: null, trending_rank: 4 } },
    ]);
  });

  it('frees changing featured slots before writing, so a swap never hits the unique index', () => {
    const changes = changedPlacements(rows, { a: { hero_position: 1 }, b: { hero_position: 2 } });
    expect(placementWrites(changes)).toEqual([
      { id: 'a', values: { hero_position: null } },
      { id: 'b', values: { hero_position: null } },
      { id: 'a', values: { hero_position: 1, trending_rank: null } },
      { id: 'b', values: { hero_position: 2, trending_rank: 3 } },
    ]);
  });

  it('does not free a slot that only changes its trending rank', () => {
    const changes = changedPlacements(rows, { b: { trending_rank: 9 } });
    expect(placementWrites(changes)).toEqual([{ id: 'b', values: { hero_position: 1, trending_rank: 9 } }]);
  });
});
