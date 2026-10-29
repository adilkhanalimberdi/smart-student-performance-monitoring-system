package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.SduConnectionStatus;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class SduConnectionTest {

	private final Instant now = Instant.parse("2026-10-30T00:00:00Z");

	private static SduConnection connection(SduConnectionStatus status, Instant expiresAt) {
		return SduConnection.builder().status(status).expiresAt(expiresAt).build();
	}

	@Test
	void expiresSoon_onlyForAConnectionEndingWithinTheWindow() {
		assertThat(connection(SduConnectionStatus.CONNECTED, now.plus(Duration.ofDays(2))).expiresSoon(now)).isTrue();
		assertThat(connection(SduConnectionStatus.CONNECTED, now.plus(Duration.ofDays(4))).expiresSoon(now)).isFalse();
		assertThat(connection(SduConnectionStatus.CONNECTED, now.minusSeconds(1)).expiresSoon(now)).isFalse();
		assertThat(connection(SduConnectionStatus.CONNECTED, null).expiresSoon(now)).isFalse();
		assertThat(connection(SduConnectionStatus.EXPIRED, now.plus(Duration.ofDays(1))).expiresSoon(now)).isFalse();
	}

}
