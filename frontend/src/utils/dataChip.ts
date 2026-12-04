import type { SduStatus } from '../types';
import { fmtDateTime, fmtRelative } from './format';

const NEEDS_RECONNECT = new Set(['EXPIRED', 'RECONNECT_REQUIRED', 'REVOKED']);

/** What the student's data chip says, or null when there is nothing worth showing yet. */
export function dataChipText(status: SduStatus | null): { text: string; needsAction: boolean; title?: string } | null {
  if (!status) return null;
  if (!status.connected && !status.status) {
    return { text: 'Connect SDU', needsAction: true, title: 'Sign in with SDU so your grades and absences appear here' };
  }
  if (!status.connected || (status.status && NEEDS_RECONNECT.has(status.status))) {
    return { text: 'Reconnect SDU', needsAction: true, title: 'Sign in with SDU again so your data keeps updating' };
  }
  if (status.syncing) return { text: 'Syncing with SDU…', needsAction: false };
  if (!status.lastSuccessAt) return { text: 'Not synced with SDU yet', needsAction: false };
  if (status.failedDatasets.length > 0) {
    return { text: 'SDU data partly updated', needsAction: true, title: `Some data could not be updated. Last full update ${fmtDateTime(status.lastSuccessAt)}` };
  }
  return { text: `Synced with SDU ${fmtRelative(status.lastSuccessAt)}`, needsAction: false, title: fmtDateTime(status.lastSuccessAt) };
}
