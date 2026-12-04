import type { AdminStudent, SduDataset, SduStatus } from '../types';

export const SDU_COMPLETE_PATH = '/auth/sdu/complete';

const errorMessages: Record<string, string> = {
  access_denied: 'You declined access on SDU Platform. Sign in again and allow access to continue.',
  invalid_state: 'This sign-in link is invalid or was already used. Please start again.',
  expired: 'The sign-in attempt took too long and expired. Please start again.',
  exchange_failed: 'SDU Platform could not confirm your sign-in. Please try again.',
  profile_failed: 'Could not read your profile from SDU. Please try again.',
  sdu_reconnect_required: 'SDU asks you to log in to the portal again. Please sign in with SDU once more.',
  sdu_error: 'SDU Platform returned an error. Please try again.',
  account_disabled: 'Your account is deactivated. Contact the administrator.',
  account_conflict: 'This SDU account is linked to a staff account. Contact the administrator.',
  invalid_request: 'SDU Platform returned an incomplete response. Please try again.',
};

export function sduErrorMessage(code: string): string {
  return errorMessages[code] || 'Signing in with SDU failed. Please try again.';
}

/** Data is still on its way from SDU: a sync is running, or the first one has not finished yet. */
export function sduPending(status: SduStatus | null | undefined): boolean {
  return Boolean(status?.connected && (status.syncing || !status.lastSyncAt));
}

/** The last sync could not refresh any of these datasets. */
export function sduFailed(status: SduStatus | null | undefined, ...datasets: SduDataset[]): boolean {
  return datasets.some(d => status?.failedDatasets?.includes(d) || status?.datasets?.some(s => s.name === d && s.failed));
}

export const datasetNames: Record<SduDataset, string> = {
  profile: 'Profile', grades: 'Grades', attendance: 'Absences', schedule: 'Schedule',
  transcript: 'Transcript', curriculum: 'Study plan',
};

export function datasetError(code: string | null): string {
  const messages: Record<string, string> = {
    timeout: 'SDU did not answer in time', sdu_unavailable: 'SDU is unavailable',
    rate_limited: 'SDU asked us to try later', forbidden: 'Sign in again and allow access',
    empty_response: 'SDU returned an incomplete response', deadline_exceeded: 'The sync time limit was reached',
    internal: 'Could not update this data',
  };
  return messages[code || ''] || 'Could not update this data';
}

/** Why a student's last sync failed, in words for an admin; equal reasons are said once. */
export function syncFailureText({ sduStatus, datasetErrors }: Pick<AdminStudent, 'sduStatus' | 'datasetErrors'>): string {
  if (sduStatus === 'REVOKED') return 'The student disconnected SDU';
  if (sduStatus !== 'CONNECTED') return 'SDU access ended; the student must sign in with SDU again';
  const names = new Map<string, string[]>();
  for (const [dataset, code] of Object.entries(datasetErrors)) {
    const reason = code === 'forbidden' ? 'SDU refused access; the student should sign in again' : datasetError(code);
    names.set(reason, [...(names.get(reason) ?? []), datasetNames[dataset as SduDataset]]);
  }
  if (names.size === 0) return 'The sync failed';
  return [...names].map(([reason, datasets]) => `${reason} (${datasets.join(', ')})`).join('; ');
}

/** Empty rows are authoritative only after this dataset has succeeded. */
export function sduDatasetReady(status: SduStatus | null | undefined, ...names: SduDataset[]): boolean {
  return names.every(name => status?.datasets?.some(d => d.name === name && d.lastSuccessAt && !d.failed));
}

const riskInputs: SduDataset[] = ['grades', 'attendance', 'transcript'];

/**
 * How old the data behind the risk score is: the oldest last success among its inputs (grades, absences,
 * transcript), or null while one of them has never synced.
 */
export function riskDataAsOf(status: SduStatus | null | undefined): string | null {
  const times = riskInputs.map(name => status?.datasets?.find(d => d.name === name)?.lastSuccessAt ?? null);
  if (times.some(time => !time)) return null;
  return (times as string[]).reduce((oldest, time) => (Date.parse(time) < Date.parse(oldest) ? time : oldest));
}

export function sduUsable(status: SduStatus | null | undefined): boolean {
  return Boolean(status?.connected && status.status === 'CONNECTED');
}

/** Whether the student must sign in with SDU again (or for the first time), now or soon. */
export function needsSduSignIn(status: SduStatus | null | undefined): boolean {
  return Boolean(status) && !(sduUsable(status) && !status?.expiresSoon);
}
