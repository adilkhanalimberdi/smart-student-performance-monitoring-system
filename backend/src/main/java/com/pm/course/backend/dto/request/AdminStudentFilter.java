package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.SduConnectionStatus;

import java.util.UUID;

/**
 * Search, filters and order of the admin student list.
 *
 * @param search           part of a name or SDU student id
 * @param advisorId        only students of this advisor
 * @param withoutAdvisor   only students without an advisor
 * @param connectionStatus only students whose SDU connection has this status
 * @param neverConnected   only students who never connected SDU
 * @param sort             {@code risk} (highest first, the default) or {@code name}
 * @param page             zero-based page
 * @param size             rows per page, 1..100
 */
public record AdminStudentFilter(String search, UUID advisorId, boolean withoutAdvisor,
								 SduConnectionStatus connectionStatus, boolean neverConnected,
								 String sort, int page, int size) {}
