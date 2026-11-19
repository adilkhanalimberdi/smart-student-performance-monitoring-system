package com.pm.course.backend.service.impl;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import com.pm.course.backend.config.AuthProperties;
import com.pm.course.backend.exception.LoginBlockedException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Counts failed password sign-ins in memory: a username is locked after {@code maxFailedAttempts} consecutive
 * failures, and all password sign-ins pause for the rest of the minute once {@code maxFailedLoginsPerMinute}
 * failures happened in it. Unknown usernames are counted exactly like real ones.
 * <p>
 * The state lives in this one backend instance and is lost on restart, which is acceptable for a single
 * instance deployment.
 */
@Slf4j
@Service
public class LoginAttemptService {

	private static final Duration WINDOW = Duration.ofMinutes(1);
	private static final long MAX_TRACKED_USERNAMES = 10_000;
	private static final int MAX_LOGGED_USERNAME_LENGTH = 64;

	private final int maxFailedAttempts;
	private final Duration lockoutDuration;
	private final int maxFailedLoginsPerMinute;
	private final Clock clock;
	private final Cache<String, Attempts> attemptsByUsername;

	// Fixed one-minute window of failed sign-ins over all usernames, guarded by this
	private Instant windowStart = Instant.EPOCH;
	private int failuresInWindow;

	@Autowired
	public LoginAttemptService(AuthProperties properties) {
		this(properties, Clock.systemUTC(), Ticker.systemTicker());
	}

	LoginAttemptService(AuthProperties properties, Clock clock, Ticker ticker) {
		this.maxFailedAttempts = properties.maxFailedAttempts();
		this.lockoutDuration = properties.lockoutDuration();
		this.maxFailedLoginsPerMinute = properties.maxFailedLoginsPerMinute();
		this.clock = clock;
		this.attemptsByUsername = Caffeine.newBuilder()
				.maximumSize(MAX_TRACKED_USERNAMES)
				.expireAfterWrite(lockoutDuration.toMillis(), TimeUnit.MILLISECONDS)
				.ticker(ticker)
				.build();
	}

	/**
	 * Reserves one attempt for the username before its password is checked, so parallel requests cannot run
	 * more guesses than allowed.
	 *
	 * @throws LoginBlockedException when the username is locked or the global limit is reached
	 */
	public void beginAttempt(String username) {
		Instant now = clock.instant();
		checkGlobalLimit(now);

		AtomicBoolean lockedNow = new AtomicBoolean();
		Attempts attempts = attemptsByUsername.asMap().compute(key(username), (k, current) -> {
			Attempts base = current == null || current.isLockOver(now) ? Attempts.NONE : current;
			if (base.isLocked(now)) {
				return base;
			}
			int started = base.started() + 1;
			if (started <= maxFailedAttempts) {
				return new Attempts(started, null);
			}
			// More attempts in flight than allowed: lock now instead of waiting for them to fail
			lockedNow.set(true);
			return new Attempts(started, now.plus(lockoutDuration));
		});

		if (lockedNow.get()) {
			logLockout(username);
		}
		if (attempts.isLocked(now)) {
			throw new LoginBlockedException(LoginBlockedException.ACCOUNT_LOCKED, Duration.between(now, attempts.lockedUntil()));
		}
	}

	/** The password was wrong (or the username unknown): locks the username once the limit is reached. */
	public void recordFailure(String username) {
		Instant now = clock.instant();
		synchronized (this) {
			rollWindow(now);
			failuresInWindow++;
		}

		AtomicBoolean lockedNow = new AtomicBoolean();
		attemptsByUsername.asMap().compute(key(username), (k, current) -> {
			Attempts base = current == null ? new Attempts(1, null) : current;
			if (base.lockedUntil() != null || base.started() < maxFailedAttempts) {
				return base;
			}
			lockedNow.set(true);
			return new Attempts(base.started(), now.plus(lockoutDuration));
		});

		if (lockedNow.get()) {
			logLockout(username);
		}
	}

	/** The password was right: the username starts from zero failures again. */
	public void recordSuccess(String username) {
		attemptsByUsername.invalidate(key(username));
	}

	private void logLockout(String username) {
		log.warn("Password sign-in locked for username '{}' for {} after {} failed attempts",
				printable(username), lockoutDuration, maxFailedAttempts);
	}

	private synchronized void checkGlobalLimit(Instant now) {
		rollWindow(now);
		if (failuresInWindow >= maxFailedLoginsPerMinute) {
			throw new LoginBlockedException(LoginBlockedException.TOO_MANY_ATTEMPTS, Duration.between(now, windowStart.plus(WINDOW)));
		}
	}

	private void rollWindow(Instant now) {
		if (!now.isBefore(windowStart.plus(WINDOW))) {
			if (failuresInWindow >= maxFailedLoginsPerMinute) {
				log.warn("Password sign-in paused for the rest of a minute after {} failed sign-ins in it", failuresInWindow);
			}
			windowStart = now;
			failuresInWindow = 0;
		}
	}

	private static String key(String username) {
		return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
	}

	// The username comes from the client: keep it on one log line and short
	private static String printable(String username) {
		String trimmed = key(username).replaceAll("\\p{Cntrl}", "?");
		return trimmed.length() > MAX_LOGGED_USERNAME_LENGTH ? trimmed.substring(0, MAX_LOGGED_USERNAME_LENGTH) + "..." : trimmed;
	}

	/**
	 * @param started     attempts begun since the last success or lock expiry, failed or still running
	 * @param lockedUntil end of the lock, or null while the username is not locked
	 */
	private record Attempts(int started, Instant lockedUntil) {

		static final Attempts NONE = new Attempts(0, null);

		boolean isLocked(Instant now) {
			return lockedUntil != null && now.isBefore(lockedUntil);
		}

		boolean isLockOver(Instant now) {
			return lockedUntil != null && !now.isBefore(lockedUntil);
		}
	}

}
