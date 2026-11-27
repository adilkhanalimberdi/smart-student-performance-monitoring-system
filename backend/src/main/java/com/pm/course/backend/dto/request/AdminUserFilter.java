package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.UserRole;

/**
 * Search and filters of the admin account list, newest first.
 *
 * @param search part of a username, full name or email
 * @param role   only this role
 * @param isActive only active (true) or deactivated (false) accounts
 * @param page   zero-based page
 * @param size   rows per page, 1..100
 */
public record AdminUserFilter(String search, UserRole role, Boolean isActive, int page, int size) {}
