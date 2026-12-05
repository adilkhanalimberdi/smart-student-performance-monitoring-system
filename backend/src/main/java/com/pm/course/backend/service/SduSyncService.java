package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.SduStatusResponse;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.SyncStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

public interface SduSyncService {

	/**
	 * @param warnings datasets that could not be refreshed; their previous data is kept
	 */
	record SyncResult(SyncStatus status, List<String> warnings, Instant finishedAt) {}

	/**
	 * Pulls the student's data from SDU into our database and recalculates risk.
	 */
	SyncResult sync(UUID studentId, SyncMode mode);

	void syncAsync(UUID studentId, SyncMode mode);

	/**
	 * A sync the student (or an admin) starts by hand; rate limited per student.
	 */
	SyncResult syncOnDemand(UUID studentId);

	/**
	 * Whether a sync of this student is running right now.
	 */
	boolean isSyncing(UUID studentId);

	/**
	 * Runs the action while no sync of this student can start, so nothing is written back while it runs, and
	 * returns its result. Fails with {@code sync_in_progress} when a sync (or another such action) is running.
	 */
	<T> T runWithoutSync(UUID studentId, Supplier<T> action);

	/**
	 * Assembles the connection and per-dataset state into the one response shape served to the student and,
	 * eventually, the admin API, so both read the exact same picture of what succeeded and what didn't.
	 */
	SduStatusResponse getStatus(UUID studentId);

}
