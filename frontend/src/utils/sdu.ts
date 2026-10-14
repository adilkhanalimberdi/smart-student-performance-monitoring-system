import type { SduDataset, SduStatus } from '../types';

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
  return datasets.some(d => status?.failedDatasets?.includes(d));
}
