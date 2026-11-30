export interface PaginatedSlice<T> {
  items: T[];
  pageIndex: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/**
 * Pure pagination helper so every modal/window fits inside a single viewport
 * with deterministic Prev/Next ("Назад"/"Далее") page navigation.
 */
export function paginateItems<T>(items: readonly T[], pageSize: number, rawPageIndex: number): PaginatedSlice<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const clampedPage = Math.max(0, Math.min(totalPages - 1, Math.floor(Number.isFinite(rawPageIndex) ? rawPageIndex : 0)));
  const start = clampedPage * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    pageIndex: clampedPage,
    totalPages,
    hasPrev: clampedPage > 0,
    hasNext: clampedPage < totalPages - 1,
  };
}
