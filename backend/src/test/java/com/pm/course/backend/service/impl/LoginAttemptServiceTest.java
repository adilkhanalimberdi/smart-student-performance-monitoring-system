package com.pm.course.backend.service.impl;

import com.pm.course.backend.config.AuthProperties;
import com.pm.course.backend.exception.LoginBlockedException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginAttemptServiceTest {

	private MutableClock clock;
	private LoginAttemptService service;

	@BeforeEach
	void setUp() {
		clock = new MutableClock(Instant.parse("2026-11-20T10:00:00Z"));
		service = newService(3, Duration.ofMinutes(15), 100);
	}

	private LoginAttemptService newService(int maxFailedAttempts, Duration lockout, int perMinute) {
		return new LoginAttemptService(
				new AuthProperties(maxFailedAttempts, lockout, perMinute),
				clock,
				() -> TimeUnit.MILLISECONDS.toNanos(clock.millis())
		);
	}

	private void fail(String username) {
		service.beginAttempt(username);
		service.recordFailure(username);
	}

	@Test
	void locksUsernameAfterMaxConsecutiveFailures() {
		fail("advisor");
		fail("advisor");
		fail("advisor");

		assertThatThrownBy(() -> service.beginAttempt("advisor"))
				.isInstanceOfSatisfying(LoginBlockedException.class, ex -> {
					assertThat(ex.getCode()).isEqualTo(LoginBlockedException.ACCOUNT_LOCKED);
					assertThat(ex.retryAfterSeconds()).isEqualTo(15 * 60);
					assertThat(ex.getMessage()).isEqualTo("Too many failed sign-in attempts. Try again in 15 minutes.");
				});
	}

	@Test
	void lockIgnoresCaseAndSurroundingSpaces() {
		fail("Advisor");
		fail(" advisor");
		fail("ADVISOR ");

		assertThatThrownBy(() -> service.beginAttempt("advisor")).isInstanceOf(LoginBlockedException.class);
	}

	@Test
	void successResetsTheFailureCount() {
		fail("advisor");
		fail("advisor");
		service.beginAttempt("advisor");
		service.recordSuccess("advisor");

		fail("advisor");
		fail("advisor");

		assertThatCode(() -> service.beginAttempt("advisor")).doesNotThrowAnyException();
	}

	@Test
	void lockEndsAfterLockoutDuration() {
		fail("advisor");
		fail("advisor");
		fail("advisor");

		clock.advance(Duration.ofMinutes(14));
		assertThatThrownBy(() -> service.beginAttempt("advisor"))
				.isInstanceOfSatisfying(LoginBlockedException.class,
						ex -> assertThat(ex.getMessage()).endsWith("Try again in 1 minute."));

		clock.advance(Duration.ofMinutes(1));
		assertThatCode(() -> service.beginAttempt("advisor")).doesNotThrowAnyException();
	}

	@Test
	void unknownUsernameIsLockedTheSameWayAsAKnownOne() {
		fail("nobody-has-this-name");
		fail("nobody-has-this-name");
		fail("nobody-has-this-name");

		assertThatThrownBy(() -> service.beginAttempt("nobody-has-this-name"))
				.isInstanceOfSatisfying(LoginBlockedException.class, ex -> {
					assertThat(ex.getCode()).isEqualTo(LoginBlockedException.ACCOUNT_LOCKED);
					assertThat(ex.getMessage()).isEqualTo("Too many failed sign-in attempts. Try again in 15 minutes.");
				});
	}

	@Test
	void otherUsernamesAreNotAffectedByALock() {
		fail("advisor");
		fail("advisor");
		fail("advisor");

		assertThatCode(() -> service.beginAttempt("admin")).doesNotThrowAnyException();
	}

	@Test
	void parallelAttemptsBeyondTheLimitAreRefusedBeforeTheirPasswordIsChecked() {
		service.beginAttempt("advisor");
		service.beginAttempt("advisor");
		service.beginAttempt("advisor");

		assertThatThrownBy(() -> service.beginAttempt("advisor"))
				.isInstanceOfSatisfying(LoginBlockedException.class,
						ex -> assertThat(ex.getCode()).isEqualTo(LoginBlockedException.ACCOUNT_LOCKED));
	}

	@Test
	void globalCapPausesEverySignInUntilTheNextMinute() {
		service = newService(5, Duration.ofMinutes(15), 4);
		fail("a");
		fail("b");
		fail("c");
		clock.advance(Duration.ofSeconds(20));
		fail("d");

		assertThatThrownBy(() -> service.beginAttempt("someone-else"))
				.isInstanceOfSatisfying(LoginBlockedException.class, ex -> {
					assertThat(ex.getCode()).isEqualTo(LoginBlockedException.TOO_MANY_ATTEMPTS);
					assertThat(ex.retryAfterSeconds()).isEqualTo(40);
				});

		clock.advance(Duration.ofSeconds(40));
		assertThatCode(() -> service.beginAttempt("someone-else")).doesNotThrowAnyException();
	}

	@Test
	void successesDoNotCountTowardsTheGlobalCap() {
		service = newService(5, Duration.ofMinutes(15), 2);
		for (int i = 0; i < 10; i++) {
			service.beginAttempt("admin");
			service.recordSuccess("admin");
		}

		assertThatCode(() -> service.beginAttempt("admin")).doesNotThrowAnyException();
	}

	private static final class MutableClock extends Clock {

		private Instant now;

		MutableClock(Instant now) {
			this.now = now;
		}

		void advance(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return now;
		}
	}

}
