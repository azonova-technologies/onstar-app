import { describe, expect, it } from 'vitest';

import {
    changedPlacements,
    placementWrites,
    rollbackWrites,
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
    // Only the row being changed is blocked; the untouched holder keeps its saved slot.
    expect(errors.a).toBeUndefined();
    expect(errors.c?.hero_position).toContain('“A”');
    expect(errors.b).toBeUndefined();
  });

  it('allows a swap once both rows are edited', () => {
    expect(validatePlacements(rows, { a: { hero_position: 1 }, b: { hero_position: 2 } })).toEqual({});
  });

  it('rejects out-of-range slots and ranks', () => {
    expect(validatePlacements(rows, { d: { hero_position: 20 } })).toEqual({});
    expect(validatePlacements(rows, { d: { hero_position: 21 } }).d?.hero_position).toBe('Choose 1–20');
    expect(validatePlacements(rows, { d: { trending_rank: 0 } }).d?.trending_rank).toBeDefined();
    expect(validatePlacements(rows, { d: { trending_rank: 1.5 } }).d?.trending_rank).toBeDefined();
  });

  it('rejects featuring a draft or a series with nothing playable', () => {
    const draft = row('e', null, null, { status: 'draft' });
    const empty = row('f', null, null, { playable_episodes: 0 });
    expect(validatePlacements([...rows, draft], { e: { hero_position: 4 } }).e?.hero_position).toContain('live');
    expect(validatePlacements([...rows, empty], { f: { hero_position: 5 } }).f?.hero_position).toContain('playable');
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
      { id: 'a', values: { hero_position: 1 } },
      { id: 'b', values: { hero_position: 2 } },
    ]);
  });

  it('does not free a slot that only changes its trending rank, and writes only that field', () => {
    const changes = changedPlacements(rows, { b: { trending_rank: 9 } });
    expect(placementWrites(changes)).toEqual([{ id: 'b', values: { trending_rank: 9 } }]);
  });
});

describe('stale and failed placements', () => {
  const live = (id: string, hero: number | null): PlacementRow => ({ id, title: id, status: 'live', poster_url: null, playable_episodes: 3, hero_position: hero, trending_rank: null });
  it('does not block saving because an untouched row is invalid', () => {
    const rows: PlacementRow[] = [{ ...live('old', 1), status: 'unpublished' }, live('b', null)];
    expect(validatePlacements(rows, { b: { trending_rank: 2 } })).toEqual({});
  });
  it('blocks taking a slot that an unpublished series still holds', () => {
    const rows: PlacementRow[] = [{ ...live('old', 1), status: 'unpublished' }, live('b', null)];
    expect(validatePlacements(rows, { b: { hero_position: 1 } }).b?.hero_position).toContain('also set');
  });
  it('rollback restores the saved values', () => {
    const changes = [
      { id: 'a', before: { hero_position: 1, trending_rank: null }, after: { hero_position: 2, trending_rank: null } },
      { id: 'b', before: { hero_position: 2, trending_rank: null }, after: { hero_position: 1, trending_rank: null } },
    ];
    const writes = rollbackWrites(changes);
    expect(writes.slice(0, 2).every((w) => w.values.hero_position === null)).toBe(true);
    expect(writes.slice(2)).toEqual([
      { id: 'a', values: { hero_position: 1 } },
      { id: 'b', values: { hero_position: 2 } },
    ]);
  });
});

describe('trending rank uniqueness', () => {
  const rank = (id: string, trending_rank: number | null, title = id): PlacementRow => ({
    id,
    title,
    status: 'live',
    poster_url: null,
    playable_episodes: 3,
    hero_position: null,
    trending_rank,
  });

  it('blocks a changed rank that another series already holds', () => {
    const errors = validatePlacements([rank('a', 1, 'Alpha'), rank('b', null, 'Beta')], { b: { trending_rank: 1 } });
    expect(errors.b?.trending_rank).toContain('Trending 1 is also set on “Alpha”');
    expect(errors.a).toBeUndefined();
  });

  it('allows a free rank and a swap that ends unique', () => {
    expect(validatePlacements([rank('a', 1), rank('b', null)], { b: { trending_rank: 2 } })).toEqual({});
    expect(validatePlacements([rank('a', 1), rank('b', 2)], { a: { trending_rank: 2 }, b: { trending_rank: 1 } })).toEqual({});
  });

  it('does not block unrelated rows when saved data already repeats a rank', () => {
    expect(validatePlacements([rank('a', 3), rank('b', 3), rank('c', null)], { c: { trending_rank: 9 } })).toEqual({});
  });
});
