import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sduPending, sduDatasetReady, sduFailed, sduUsable, datasetError } from '../src/utils/sdu.ts';

const status = { connected: true, status: 'CONNECTED', syncing: false, lastSyncAt: '2026-10-22T03:00:00Z',
  lastSuccessAt: null, failedDatasets: [], datasets: [] };

test('an attempt finishing does not prove an empty dataset is complete', () => {
  assert.equal(sduDatasetReady(null, 'grades'), false);
  assert.equal(sduDatasetReady(status, 'grades'), false);
  const grades = { name: 'grades', lastSuccessAt: '2026-10-21T03:00:00Z', failed: false };
  assert.equal(sduDatasetReady({ ...status, datasets: [grades] }, 'grades'), true);
  assert.equal(sduDatasetReady({ ...status, datasets: [grades] }, 'grades', 'attendance'), false);
  assert.equal(sduDatasetReady({ ...status, datasets: [{ ...grades, failed: true }] }, 'grades'), false);
});

test('expired and reconnect-required connections cannot offer sync', () => {
  for (const connection of ['EXPIRED', 'RECONNECT_REQUIRED', 'REVOKED']) {
    assert.equal(sduUsable({ ...status, status: connection }), false);
  }
  assert.equal(sduUsable(status), true);
});

test('failed initial sync stops being pending, and per-dataset failure is recognized', () => {
  assert.equal(sduPending({ ...status, lastSyncAt: null }), true);
  assert.equal(sduPending(status), false);
  assert.equal(sduPending({ ...status, syncing: true }), true);
  assert.equal(sduFailed({ ...status, datasets: [{ name: 'grades', failed: true }] }, 'grades'), true);
});

test('every contract error has a plain-language message', () => {
  for (const code of ['timeout', 'sdu_unavailable', 'rate_limited', 'forbidden', 'empty_response', 'deadline_exceeded', 'internal']) {
    assert.ok(datasetError(code).length > 10);
    assert.ok(!datasetError(code).includes('_'));
  }
  assert.equal(datasetError('unknown'), 'Could not update this data');
});
