import type { Page } from '@/types/genre';

/**
 * Offset paging shared by Search (2.3) and the Genre / See all grids (2.5).
 * Cursor = offset as a string. A missing or bad cursor starts from the top.
 */
export function pageOf<T>(items: readonly T[], cursor: string | null, pageSize: number): Page<T> {
  const parsed = cursor === null ? 0 : Number.parseInt(cursor, 10);
  const start = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  const end = start + pageSize;
  return {
    items: items.slice(start, end),
    total: items.length,
    nextCursor: end < items.length ? String(end) : null,
  };
}
