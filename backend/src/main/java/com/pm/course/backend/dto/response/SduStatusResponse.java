package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;

import java.time.Instant;
import java.util.List;

/**
 * @param syncing        a sync with SDU is running right now
 * @param failedDatasets datasets the last sync could not refresh (profile, grades, attendance, transcript,
 *                       curriculum, schedule); their previous data, if any, is kept
 */
public record SduStatusResponse(
		boolean connected,
		SduConnectionStatus status,
		Instant expiresAt,
		Instant lastSyncAt,
		SyncStatus lastSyncStatus,
		String lastSyncError,
		boolean syncing,
		List<String> failedDatasets
) {}
