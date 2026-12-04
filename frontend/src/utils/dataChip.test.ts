import { describe, expect, it } from 'vitest';
import type { SduStatus } from '../types';
import { dataChipText } from './dataChip';

const status = (overrides: Partial<SduStatus>): SduStatus => ({
  connected: true, status: 'CONNECTED', expiresAt: null, lastSyncAt: null, lastSyncStatus: null, lastSyncError: null,
  syncing: false, failedDatasets: [], lastSuccessAt: '2026-11-20T10:00:00Z', riskUpToDate: true, expiresSoon: false, datasets: [],
  ...overrides,
});

describe('dataChipText', () => {
  it('asks to reconnect when SDU access ended', () => {
    expect(dataChipText(status({ status: 'EXPIRED' }))).toMatchObject({ text: 'Reconnect SDU', needsAction: true });
    expect(dataChipText(status({ connected: false, status: 'REVOKED' }))).toMatchObject({ text: 'Reconnect SDU' });
    expect(dataChipText(status({ connected: false, status: null }))).toMatchObject({ text: 'Connect SDU', needsAction: true });
  });

  it('says when data was updated, or that it is updating', () => {
    expect(dataChipText(status({}))?.text).toMatch(/^Synced with SDU /);
    expect(dataChipText(status({ syncing: true }))?.text).toBe('Syncing with SDU…');
    expect(dataChipText(status({ lastSuccessAt: null }))?.text).toBe('Not synced with SDU yet');
  });

  it('warns when some data could not be updated', () => {
    expect(dataChipText(status({ failedDatasets: ['grades'] }))).toMatchObject({ text: 'SDU data partly updated', needsAction: true });
  });

  it('shows nothing before the status is known', () => {
    expect(dataChipText(null)).toBeNull();
  });
});
