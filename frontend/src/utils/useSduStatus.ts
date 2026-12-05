import { useEffect, useEffectEvent, useState } from 'react';
import type { SduStatus } from '../types';
import { studentService } from '../service/studentService';
import { sduPending } from './sdu';
import { recall, remember } from './responseCache';

// While SDU data is on its way, check often so rows show up as soon as they are saved
const PENDING_POLL_MS = 2000;
const IDLE_POLL_MS = 30_000;
const ERROR_POLL_MS = 10_000;
/** Shared with the top line's chip, so both show the last known state at once. */
export const SDU_STATUS_KEY = 'sdu-status';

/**
 * The signed-in student's SDU connection, re-read while a sync runs. `onUpdate` fires on every check made
 * while data is pending and once when the sync finishes, so pages can pick up rows as they arrive.
 */
export function useSduStatus(onUpdate?: () => void) {
  const [status, setStatus] = useState<SduStatus | null>(() => recall<SduStatus>(SDU_STATUS_KEY));
  const notify = useEffectEvent(() => onUpdate?.());

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let wasPending = false;
    let lastRevision: string | undefined;

    const check = async () => {
      try {
        const next = await studentService.getSduStatus();
        remember(SDU_STATUS_KEY, next);
        if (cancelled) return;
        setStatus(next);
        const pending = sduPending(next);
        const revision = JSON.stringify([next.lastSyncAt, next.datasets]);
        if (pending || wasPending || (lastRevision !== undefined && revision !== lastRevision)) notify();
        lastRevision = revision;
        wasPending = pending;
        timer = window.setTimeout(check, pending ? PENDING_POLL_MS : IDLE_POLL_MS);
      } catch {
        if (!cancelled) timer = window.setTimeout(check, ERROR_POLL_MS);
      }
    };
    void check();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return status;
}
