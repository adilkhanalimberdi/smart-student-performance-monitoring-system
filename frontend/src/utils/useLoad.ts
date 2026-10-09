import { useCallback, useEffect, useEffectEvent, useState } from 'react';

/**
 * Loads data on mount and whenever `deps` change; `reload` keeps old data visible while refetching.
 */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const runLoader = useEffectEvent(loader);
  const depsKey = JSON.stringify(deps);

  useEffect(() => {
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
  }, [depsKey, version]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion(v => v + 1);
  }, []);

  return { data, error, loading, reload };
}
