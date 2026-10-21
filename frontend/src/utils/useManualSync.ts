import { useCallback, useEffect, useRef, useState } from 'react';
import { studentService } from '../service';

/** Runs a by-hand SDU sync, then reloads; failures stay quiet because the page shows what is missing. */
export function useManualSync(afterSync: () => void) {
  const [syncing, setSyncing] = useState(false);
  const [failed, setFailed] = useState(false);
  const after = useRef(afterSync);
  useEffect(() => {
    after.current = afterSync;
  });
  const run = useCallback(async () => {
    setSyncing(true);
    setFailed(false);
    try {
      await studentService.sync();
    } catch {
      setFailed(true);
    } finally {
      setSyncing(false);
      after.current();
    }
  }, []);
  return { run, syncing, failed };
}
