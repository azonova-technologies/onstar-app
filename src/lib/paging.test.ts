import { pageOf } from '@/lib/paging';

const items = Array.from({ length: 70 }, (_, index) => index);

describe('pageOf', () => {
  it('returns the first page with a cursor to the next', () => {
    expect(pageOf(items, null, 30)).toEqual({ items: items.slice(0, 30), total: 70, nextCursor: '30' });
  });

  it('follows cursors to the last, shorter page', () => {
    expect(pageOf(items, '30', 30).items).toEqual(items.slice(30, 60));
    expect(pageOf(items, '60', 30)).toEqual({ items: items.slice(60), total: 70, nextCursor: null });
  });

  it('starts from the top for a bad cursor', () => {
    for (const cursor of ['abc', '-5', '0', '']) {
      expect(pageOf(items, cursor, 30).items[0]).toBe(0);
    }
  });

  it('is empty past the end, and for no items', () => {
    expect(pageOf(items, '90', 30)).toEqual({ items: [], total: 70, nextCursor: null });
    expect(pageOf([], null, 30)).toEqual({ items: [], total: 0, nextCursor: null });
  });

  it('has no next cursor when the items fill exactly one page', () => {
    expect(pageOf(items.slice(0, 30), null, 30).nextCursor).toBeNull();
  });
});
