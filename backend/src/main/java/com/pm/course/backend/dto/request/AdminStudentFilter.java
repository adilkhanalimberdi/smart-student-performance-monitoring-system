package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.SduConnectionStatus;

import java.util.UUID;

/**
 * Search, filters and order of the admin student list.
 *
 * @param search           part of a name or SDU student id
 * @param advisorId        only students of this advisor
 * @param hasAdvisor       only students with (true) or without (false) an advisor
 * @param sduStatus        only students whose SDU connection has this status
 * @param isNeverConnected only students who never connected SDU
 * @param sort             {@code risk} (highest first, the default) or {@code name}
 * @param page             zero-based page
 * @param size             rows per page, 1..100
 */
public record AdminStudentFilter(String search, UUID advisorId, Boolean hasAdvisor,
								 SduConnectionStatus sduStatus, boolean isNeverConnected,
								 String sort, int page, int size) {}
