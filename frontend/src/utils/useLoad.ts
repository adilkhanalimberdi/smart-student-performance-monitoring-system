import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { hasRemembered, recall, remember } from './responseCache';

interface LoadOptions {
  /** False makes it wait (still loading) until what the loader needs is known, so it never shows the wrong request first. */
  isEnabled?: boolean;
  /**
   * A name for the request: the last answer for it (and these deps) is shown at once on the next visit, then replaced by
   * the fresh one. Leave it out for data that must never be shown old.
   */
  cacheAs?: string;
}

/**
 * Loads data on mount and whenever `deps` change; `reload` keeps old data visible while refetching. It always asks the
 * server, also when it can show a remembered answer first.
 */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = [], { isEnabled = true, cacheAs }: LoadOptions = {}) {
  const depsKey = JSON.stringify(deps);
  const cacheKey = cacheAs ? `${cacheAs}:${depsKey}` : null;
  const [data, setData] = useState<T | null>(() => (cacheKey ? recall<T>(cacheKey) : null));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => !(cacheKey && hasRemembered(cacheKey)));
  const [version, setVersion] = useState(0);
  const runLoader = useEffectEvent(loader);

  // Another request (a new term, another student): show its remembered answer at once. Adjusted while rendering.
  const [shownKey, setShownKey] = useState(cacheKey);
  if (shownKey !== cacheKey) {
    setShownKey(cacheKey);
    if (cacheKey && hasRemembered(cacheKey)) setData(recall<T>(cacheKey));
  }

  useEffect(() => {
    if (!isEnabled) return;
    let ignore = false;
    runLoader()
      .then(result => {
        if (cacheKey) remember(cacheKey, result);
        if (!ignore) {
          setData(result);
          setError(null);
        }
      })
      .catch(err => {
        if (!ignore) setError(err instanceof Error ? err.message : 'Failed to load data');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [cacheKey, depsKey, version, isEnabled]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion(v => v + 1);
  }, []);

  return { data, error, loading, reload };
}
