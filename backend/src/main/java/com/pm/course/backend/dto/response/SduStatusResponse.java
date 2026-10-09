package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;

import java.time.Instant;

public record SduStatusResponse(
		boolean connected,
		SduConnectionStatus status,
		Instant expiresAt,
		Instant lastSyncAt,
		SyncStatus lastSyncStatus,
		String lastSyncError
) {}
