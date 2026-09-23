package com.pm.course.backend.dto.response;

public record AuthResponse(
		String accessToken,
		String refreshToken
) {}
