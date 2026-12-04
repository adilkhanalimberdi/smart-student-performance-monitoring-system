import { describe, expect, it } from 'vitest';
import type { SduStatus } from '../types';
import { needsSduSignIn, syncFailureText } from './sdu';

describe('syncFailureText', () => {
  it('says an equal reason once, with the datasets it concerns', () => {
    expect(syncFailureText({ sduStatus: 'CONNECTED', datasetErrors: { grades: 'sdu_unavailable', schedule: 'sdu_unavailable', transcript: 'timeout' } }))
      .toBe('SDU is unavailable (Grades, Schedule); SDU did not answer in time (Transcript)');
  });

  it('tells the admin what the student must do, without old dataset errors', () => {
    expect(syncFailureText({ sduStatus: 'EXPIRED', datasetErrors: { transcript: 'timeout' } }))
      .toBe('SDU access ended; the student must sign in with SDU again');
    expect(syncFailureText({ sduStatus: 'REVOKED', datasetErrors: {} })).toBe('The student disconnected SDU');
  });

  it('never shows a raw code', () => {
    expect(syncFailureText({ sduStatus: 'CONNECTED', datasetErrors: { grades: 'some_code' } })).toBe('Could not update this data (Grades)');
  });
});

describe('needsSduSignIn', () => {
  const status = (overrides: Partial<SduStatus>): SduStatus => ({
    connected: true, status: 'CONNECTED', expiresAt: null, lastSyncAt: null, lastSyncStatus: null, lastSyncError: null,
    syncing: false, failedDatasets: [], lastSuccessAt: null, riskUpToDate: true, expiresSoon: false, datasets: [],
    ...overrides,
  });

  it('asks for SDU sign-in when access ended, is ending or never started', () => {
    expect(needsSduSignIn(status({ status: 'EXPIRED' }))).toBe(true);
    expect(needsSduSignIn(status({ expiresSoon: true }))).toBe(true);
    expect(needsSduSignIn(status({ connected: false, status: null }))).toBe(true);
  });

  it('stays quiet while the connection works or the status is unknown', () => {
    expect(needsSduSignIn(status({}))).toBe(false);
    expect(needsSduSignIn(null)).toBe(false);
  });
});
