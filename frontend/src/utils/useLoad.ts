import { useCallback, useEffect, useEffectEvent, useState } from 'react';

/**
 * Loads data on mount and whenever `deps` change; `reload` keeps old data visible while refetching. With `isEnabled` false
 * it waits (still loading) until what the loader needs is known, so it never shows data for the wrong request first.
 */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = [], isEnabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const runLoader = useEffectEvent(loader);
  const depsKey = JSON.stringify(deps);

  useEffect(() => {
    if (!isEnabled) return;
    let ignore = false;
    runLoader()
      .then(result => {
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
  }, [depsKey, version, isEnabled]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion(v => v + 1);
  }, []);

  return { data, error, loading, reload };
}
