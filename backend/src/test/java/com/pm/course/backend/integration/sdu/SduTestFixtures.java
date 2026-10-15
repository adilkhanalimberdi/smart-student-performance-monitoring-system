package com.pm.course.backend.integration.sdu;

import com.pm.course.backend.config.SduProperties;

import java.time.Duration;
import java.util.Base64;

public final class SduTestFixtures {

	public static final String BASE_URL = "https://sdu.test";
	public static final String CLIENT_ID = "client-123";
	public static final String REDIRECT_URI = "http://localhost:8080/api/v1/auth/sdu/callback";
	public static final String FRONTEND_URL = "http://localhost:5173/auth/sdu/complete";
	public static final String KEY = Base64.getEncoder().encodeToString(new byte[32]);

	private SduTestFixtures() {
	}

	public static SduProperties properties() {
		return properties(KEY);
	}

	public static SduProperties properties(String key) {
		return new SduProperties(BASE_URL, CLIENT_ID, REDIRECT_URI, null, FRONTEND_URL, key,
				Duration.ofMinutes(10), Duration.ofSeconds(60), false, null, null, Duration.ofMinutes(2), 4,
				Duration.ofMinutes(8));
	}

}
