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
	void underAttackUsernamesWithFailedAttemptsWaitForTheNextMinute() {
		service = newService(5, Duration.ofMinutes(15), 4);
		fail("a");
		fail("b");
		fail("c");
		clock.advance(Duration.ofSeconds(20));
		fail("d");

		assertThatThrownBy(() -> service.beginAttempt("a"))
				.isInstanceOfSatisfying(LoginBlockedException.class, ex -> {
					assertThat(ex.getCode()).isEqualTo(LoginBlockedException.TOO_MANY_ATTEMPTS);
					assertThat(ex.retryAfterSeconds()).isEqualTo(40);
				});

		clock.advance(Duration.ofSeconds(40));
		assertThatCode(() -> service.beginAttempt("a")).doesNotThrowAnyException();
	}

	@Test
	void underAttackAUsernameWithoutFailedAttemptsCanStillSignIn() {
		service = newService(5, Duration.ofMinutes(15), 3);
		fail("a");
		fail("b");
		fail("c");

		assertThatCode(() -> service.beginAttempt("admin")).doesNotThrowAnyException();
		service.recordSuccess("admin");
	}

	@Test
	void underAttackEachUsernameGetsOneGuess() {
		service = newService(5, Duration.ofMinutes(15), 3);
		fail("a");
		fail("b");
		fail("c");

		fail("advisor");

		assertThatThrownBy(() -> service.beginAttempt("advisor"))
				.isInstanceOfSatisfying(LoginBlockedException.class,
						ex -> assertThat(ex.getCode()).isEqualTo(LoginBlockedException.TOO_MANY_ATTEMPTS));
	}

	@Test
	void runningAttemptsCountTowardsTheGlobalCapSoParallelRequestsCannotSkipIt() {
		service = newService(5, Duration.ofMinutes(15), 3);
		service.beginAttempt("a");
		service.beginAttempt("b");
		service.beginAttempt("c");
		service.beginAttempt("d");

		assertThatThrownBy(() -> service.beginAttempt("d"))
				.isInstanceOfSatisfying(LoginBlockedException.class,
						ex -> assertThat(ex.getCode()).isEqualTo(LoginBlockedException.TOO_MANY_ATTEMPTS));
	}

	@Test
	void successesDoNotCountTowardsTheGlobalCap() {
		service = newService(5, Duration.ofMinutes(15), 2);
		for (int i = 0; i < 10; i++) {
			service.beginAttempt("admin");
			service.recordSuccess("admin");
		}
		fail("advisor");

		assertThatCode(() -> service.beginAttempt("advisor")).doesNotThrowAnyException();
	}

	@Test
	void cancelledAttemptsDoNotCountAsFailures() {
		for (int i = 0; i < 10; i++) {
			service.beginAttempt("advisor");
			service.cancelAttempt("advisor");
		}

		assertThatCode(() -> service.beginAttempt("advisor")).doesNotThrowAnyException();
	}

	@Test
	void invalidSettingsStopTheStartup() {
		assertThatThrownBy(() -> new AuthProperties(0, Duration.ofMinutes(15), 30))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new AuthProperties(5, Duration.ZERO, 30))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new AuthProperties(5, Duration.ofMinutes(15), -1))
				.isInstanceOf(IllegalArgumentException.class);
		assertThat(new AuthProperties(null, null, null))
				.isEqualTo(new AuthProperties(5, Duration.ofMinutes(15), 30));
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
