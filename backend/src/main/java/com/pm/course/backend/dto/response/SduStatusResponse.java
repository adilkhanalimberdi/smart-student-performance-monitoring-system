package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;

import java.time.Instant;
import java.util.List;

/**
 * @param syncing        a sync with SDU is running right now
 * @param failedDatasets datasets that are currently failing (derived from {@code datasets}); their
 *                       previous data, if any, is kept
 * @param lastSuccessAt  the last time a run finished with no dataset left failing
 * @param riskUpToDate   grades, attendance and transcript have all succeeded at least once and none of
 *                       them is currently failing; false means the risk score may be stale or missing
 * @param expiresSoon    connected and {@code expiresAt} is within 3 days
 * @param datasets       all six datasets, always present even when never synced
 */
public record SduStatusResponse(
		boolean connected,
		SduConnectionStatus status,
		Instant expiresAt,
		Instant lastSyncAt,
		SyncStatus lastSyncStatus,
		String lastSyncError,
		boolean syncing,
		List<String> failedDatasets,
		Instant lastSuccessAt,
		boolean riskUpToDate,
		boolean expiresSoon,
		List<DatasetSyncState> datasets
) {

	public record DatasetSyncState(
			String name,
			Instant lastSuccessAt,
			Instant lastAttemptAt,
			boolean failed,
			String errorCode
	) {}
}
