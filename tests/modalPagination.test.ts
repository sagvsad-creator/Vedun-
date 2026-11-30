import { describe, expect, it } from 'vitest';
import { paginateItems } from '../src/utils/modalPagination';

describe('modalPagination', () => {
  it('slices items cleanly across pages and clamps out-of-range indices', () => {
    const data = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const p0 = paginateItems(data, 3, 0);
    expect(p0.items).toEqual(['a', 'b', 'c']);
    expect(p0.pageIndex).toBe(0);
    expect(p0.totalPages).toBe(3);
    expect(p0.hasPrev).toBe(false);
    expect(p0.hasNext).toBe(true);

    const p2 = paginateItems(data, 3, 2);
    expect(p2.items).toEqual(['g']);
    expect(p2.hasPrev).toBe(true);
    expect(p2.hasNext).toBe(false);

    const clampedHigh = paginateItems(data, 3, 99);
    expect(clampedHigh.pageIndex).toBe(2);
    expect(clampedHigh.items).toEqual(['g']);

    const clampedLow = paginateItems(data, 3, -5);
    expect(clampedLow.pageIndex).toBe(0);
    expect(clampedLow.items).toEqual(['a', 'b', 'c']);
  });

  it('handles empty arrays and invalid page sizes safely', () => {
    const empty = paginateItems([], 4, 2);
    expect(empty.items).toEqual([]);
    expect(empty.pageIndex).toBe(0);
    expect(empty.totalPages).toBe(1);
    expect(empty.hasPrev).toBe(false);
    expect(empty.hasNext).toBe(false);

    const safeSize = paginateItems([1, 2], 0, 1);
    expect(safeSize.totalPages).toBe(2);
    expect(safeSize.items).toEqual([2]);
  });
});
