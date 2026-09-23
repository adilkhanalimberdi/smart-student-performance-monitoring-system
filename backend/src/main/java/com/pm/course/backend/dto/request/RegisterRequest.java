package com.pm.course.backend.dto.request;

public record RegisterRequest(
		String username,
		String email,
		String password,
		String fullName
) {}
