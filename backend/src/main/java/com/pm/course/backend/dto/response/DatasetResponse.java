package com.pm.course.backend.dto.response;

import java.time.Instant;
import java.util.List;

/**
 * Rows synced from SDU, with the time SDU finished reading them (null when nothing was synced yet).
 */
public record DatasetResponse<T>(
		List<T> items,
		Instant fetchedAt
) {}
