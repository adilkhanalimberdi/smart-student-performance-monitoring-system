package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.RiskLevel;

/**
 * Search, filters and order of the advisor's student list (US16).
 *
 * @param search     part of a name or SDU student id
 * @param level      only this risk level
 * @param isDataStale only students whose data may be old
 * @param sort       {@code risk} (highest first, the default) or {@code name}
 * @param page       zero-based page
 * @param size       rows per page, 1..100
 */
public record AdviseeFilter(String search, RiskLevel level, boolean isDataStale, String sort, int page, int size) {}
