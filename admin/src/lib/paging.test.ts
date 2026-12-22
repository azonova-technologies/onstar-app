import { describe, expect, it } from 'vitest';

import { fetchAllPages } from './paging';

const source = (count: number) => (from: number, to: number) =>
  Promise.resolve({ data: Array.from({ length: Math.max(0, Math.min(count - 1, to) - from + 1) }, (_, i) => from + i), error: null });

describe('fetchAllPages', () => {
  it('returns a short list from one request', async () => {
    expect(await fetchAllPages(source(3), 5)).toEqual([0, 1, 2]);
  });

  it('keeps reading past the page size', async () => {
    const rows = await fetchAllPages(source(12), 5);
    expect(rows).toHaveLength(12);
    expect(rows[11]).toBe(11);
  });

  it('stops after an empty page when the count is an exact multiple', async () => {
    expect(await fetchAllPages(source(10), 5)).toHaveLength(10);
  });

  it('handles an empty list and a null page', async () => {
    expect(await fetchAllPages(source(0), 5)).toEqual([]);
    expect(await fetchAllPages(() => Promise.resolve({ data: null, error: null }), 5)).toEqual([]);
  });

  it('throws the database message', async () => {
    await expect(fetchAllPages(() => Promise.resolve({ data: null, error: { message: 'boom' } }), 5)).rejects.toThrow('boom');
  });
});
