import type { SeriesStatus } from '../../lib/format';
import { HERO_SLOTS } from '../series-editor/editor-rules';

/** Where one series sits on the app's Home screen. */
export type Placement = {
  /** 1–HERO_SLOTS: its slot in the Featured banner; null = not featured. */
  hero_position: number | null;
  /** 1+: its place in the Trending rail; null = not ranked. */
  trending_rank: number | null;
};

export type PlacementRow = Placement & {
  id: string;
  title: string;
  status: SeriesStatus;
  poster_url: string | null;
  /** Length of the app's playable run from EP 1 (`admin_series_overview.playable`) — same gate as the consumer app. */
  playable_episodes: number;
};

export type PlacementEdits = Readonly<Record<string, Partial<Placement>>>;
export type PlacementErrors = Record<string, Partial<Record<keyof Placement, string>>>;

export function effectivePlacement(row: PlacementRow, edits: PlacementEdits): Placement {
  return { hero_position: row.hero_position, trending_rank: row.trending_rank, ...edits[row.id] };
}

/** Featured slots first (1 → HERO_SLOTS), then trending rank, then title. Sorted by the saved values so rows don't jump while editing. */
export function sortPlacements(rows: readonly PlacementRow[]): PlacementRow[] {
  const rank = (value: number | null) => value ?? Number.POSITIVE_INFINITY;
  return [...rows].sort(
    (a, b) =>
      rank(a.hero_position) - rank(b.hero_position) ||
      rank(a.trending_rank) - rank(b.trending_rank) ||
      a.title.localeCompare(b.title),
  );
}

/** Featured position must be 1–HERO_SLOTS, unique, and on a series the Home app can show. */
export function validatePlacements(rows: readonly PlacementRow[], edits: PlacementEdits): PlacementErrors {
  const errors: PlacementErrors = {};
  const holders = new Map<number, PlacementRow[]>();
  const rankHolders = new Map<number, PlacementRow[]>();
  for (const row of rows) {
    const { hero_position, trending_rank } = effectivePlacement(row, edits);
    // A value that is still what the database holds is never blocked here: a series that was unpublished
    // while featured must not stop an admin from saving unrelated rows.
    const heroChanged = hero_position !== row.hero_position;
    if (hero_position !== null) {
      if (!Number.isInteger(hero_position) || hero_position < 1 || hero_position > HERO_SLOTS) {
        errors[row.id] = { ...errors[row.id], hero_position: `Choose 1–${HERO_SLOTS}` };
      } else {
        if (heroChanged && row.status !== 'live') {
          errors[row.id] = { ...errors[row.id], hero_position: 'Only live series appear on Home' };
        } else if (heroChanged && row.playable_episodes < 1) {
          errors[row.id] = {
            ...errors[row.id],
            hero_position: 'Needs a playable episode (published + video) before it can feature',
          };
        }
        // Every holder counts, live or not: the database allows each slot once.
        holders.set(hero_position, [...(holders.get(hero_position) ?? []), row]);
      }
    }
    if (trending_rank !== null && trending_rank !== row.trending_rank && (!Number.isInteger(trending_rank) || trending_rank < 1)) {
      errors[row.id] = { ...errors[row.id], trending_rank: 'Enter 1 or more' };
    } else if (trending_rank !== null && Number.isInteger(trending_rank) && trending_rank >= 1) {
      rankHolders.set(trending_rank, [...(rankHolders.get(trending_rank) ?? []), row]);
    }
  }
  for (const [position, sharing] of holders) {
    if (sharing.length < 2) continue;
    for (const row of sharing) {
      if (effectivePlacement(row, edits).hero_position === row.hero_position) continue;
      const others = sharing.filter((other) => other.id !== row.id).map((other) => `“${other.title}”`);
      errors[row.id] = { ...errors[row.id], hero_position: `Featured ${position} is also set on ${others.join(', ')}` };
    }
  }
  // Two series on one Trending place would tie in the app, so a changed rank can't repeat another series' rank.
  for (const [rank, sharing] of rankHolders) {
    if (sharing.length < 2) continue;
    for (const row of sharing) {
      if (effectivePlacement(row, edits).trending_rank === row.trending_rank) continue;
      const others = sharing.filter((other) => other.id !== row.id).map((other) => `“${other.title}”`);
      errors[row.id] = { ...errors[row.id], trending_rank: `Trending ${rank} is also set on ${others.join(', ')}` };
    }
  }
  return errors;
}

export type PlacementChange = { id: string; before: Placement; after: Placement };

/** Only rows whose values really differ from what is saved. */
export function changedPlacements(rows: readonly PlacementRow[], edits: PlacementEdits): PlacementChange[] {
  const changes: PlacementChange[] = [];
  for (const row of rows) {
    const after = effectivePlacement(row, edits);
    if (after.hero_position !== row.hero_position || after.trending_rank !== row.trending_rank) {
      changes.push({ id: row.id, before: { hero_position: row.hero_position, trending_rank: row.trending_rank }, after });
    }
  }
  return changes;
}

/** The writes that put every changed row back to its saved values (used when a save fails half-way). */
export function rollbackWrites(changes: readonly PlacementChange[]): PlacementWrite[] {
  return placementWrites(changes.map((change) => ({ id: change.id, before: change.after, after: change.before })));
}

export type PlacementWrite = { id: string; values: Partial<Placement> };

/**
 * `series.hero_position` is unique in the database, so swapping two series (1 ↔ 2) can't be written
 * row by row. Step 1 frees every featured slot that is changing; step 2 writes the final values.
 */
export function placementWrites(changes: readonly PlacementChange[]): PlacementWrite[] {
  const release = changes
    .filter((change) => change.before.hero_position !== null && change.before.hero_position !== change.after.hero_position)
    .map((change) => ({ id: change.id, values: { hero_position: null } }));
  // Field-minimal writes: a field that did not change is never written, so saving one
  // field can't clobber a concurrent admin's edit of the other.
  const final = changes.map((change) => {
    const values: Partial<Placement> = {};
    if (change.after.hero_position !== change.before.hero_position) values.hero_position = change.after.hero_position;
    if (change.after.trending_rank !== change.before.trending_rank) values.trending_rank = change.after.trending_rank;
    return { id: change.id, values };
  });
  return [...release, ...final];
}
