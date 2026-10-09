package com.pm.course.backend.dto.response;

/**
 * A freshly generated password, returned once so the admin can hand it over. It is not stored in plain text.
 */
public record AdminPasswordResetResponse(
		String username,
		String password
) {}
