package com.pm.course.backend.dto.request;

public record LoginRequest(
		String username,
		String password
) {}
