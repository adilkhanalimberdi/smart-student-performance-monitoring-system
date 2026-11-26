import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Search, filters and page of a list, kept in the URL so a refresh, Back or a shared link shows the same list. Any
 * change other than the page goes back to the first page. History is replaced, so typing a search does not fill it.
 */
export function useListParams() {
  const [params, setParams] = useSearchParams();

  const get = useCallback((name: string) => params.get(name) ?? '', [params]);
  const page = Math.max(0, Number.parseInt(params.get('page') ?? '0', 10) || 0);

  const set = useCallback((name: string, value: string | null) => {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(name, value);
      else next.delete(name);
      if (name !== 'page') next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  const setPage = useCallback((value: number) => set('page', value > 0 ? String(value) : null), [set]);

  return { get, set, page, setPage };
}
