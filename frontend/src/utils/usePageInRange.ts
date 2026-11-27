import { useEffect } from 'react';
import type { Page } from '../types';

/**
 * Moves to the last page when the URL points past the end (an old link, or the last row of a page was read or
 * filtered away), so the list never shows an empty page with no way back.
 */
export function usePageInRange(page: Page<unknown>['page'] | undefined, setPage: (page: number) => void) {
  const lastPage = page ? Math.max(0, page.totalPages - 1) : 0;
  const isPastEnd = page != null && page.number > lastPage;
  useEffect(() => {
    if (isPastEnd) setPage(lastPage);
  }, [isPastEnd, lastPage, setPage]);
}
