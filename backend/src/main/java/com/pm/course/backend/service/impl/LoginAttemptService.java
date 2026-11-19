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
 * Counts password sign-in attempts in memory (decision D13, refined in D23).
 * <ul>
 *   <li>A username is locked for {@code lockoutDuration} after {@code maxFailedAttempts} consecutive failures.</li>
 *   <li>Once {@code maxFailedLoginsPerMinute} sign-ins failed (or are still running) within one minute, the
 *       site is under a guessing attack: for the rest of that minute only usernames without earlier failed
 *       attempts may try. Staff typing the right password at the first try still get in, while every username
 *       gets one guess until its failures expire.</li>
 * </ul>
 * Attempts are reserved before the password is checked, so parallel requests cannot run more guesses than the
 * limits allow. Unknown usernames are counted exactly like real ones. The state lives in this one backend
 * instance and is lost on restart, which is acceptable for a single instance deployment.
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

	// Fixed one-minute window of failed or running sign-ins over all usernames, guarded by this
	private Instant windowStart = Instant.EPOCH;
	private int attemptsInWindow;
	private boolean attackLogged;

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
	 * Reserves one attempt for the username before its password is checked. Every call must be followed by
	 * {@link #recordSuccess}, {@link #recordFailure} or {@link #cancelAttempt}.
	 *
	 * @throws LoginBlockedException when the username is locked, or the site is under attack and this username
	 *                               already has failed attempts
	 */
	public void beginAttempt(String username) {
		Instant now = clock.instant();
		String key = key(username);
		Attempts current = attemptsByUsername.getIfPresent(key);
		if (current != null && current.isLocked(now)) {
			throw new LoginBlockedException(LoginBlockedException.ACCOUNT_LOCKED, Duration.between(now, current.lockedUntil()));
		}
		reserveInWindow(now, current != null && !current.isLockOver(now) && current.started() > 0);

		AtomicBoolean lockedNow = new AtomicBoolean();
		Attempts attempts = attemptsByUsername.asMap().compute(key, (normalizedUsername, existing) -> {
			Attempts base = existing == null || existing.isLockOver(now) ? Attempts.NONE : existing;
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
			log.warn("Password sign-in locked for username '{}' for {}: more than {} attempts at the same time",
					printable(username), lockoutDuration, maxFailedAttempts);
		}
		if (attempts.isLocked(now)) {
			releaseInWindow();
			throw new LoginBlockedException(LoginBlockedException.ACCOUNT_LOCKED, Duration.between(now, attempts.lockedUntil()));
		}
	}

	/** The password was wrong (or the username unknown): locks the username once the limit is reached. */
	public void recordFailure(String username) {
		Instant now = clock.instant();
		AtomicBoolean lockedNow = new AtomicBoolean();
		attemptsByUsername.asMap().compute(key(username), (normalizedUsername, existing) -> {
			Attempts base = existing == null ? new Attempts(1, null) : existing;
			if (base.lockedUntil() != null || base.started() < maxFailedAttempts) {
				return base;
			}
			lockedNow.set(true);
			return new Attempts(base.started(), now.plus(lockoutDuration));
		});

		if (lockedNow.get()) {
			log.warn("Password sign-in locked for username '{}' for {} after {} failed attempts",
					printable(username), lockoutDuration, maxFailedAttempts);
		}
	}

	/** The password was right: the username starts from zero failures again. */
	public void recordSuccess(String username) {
		releaseInWindow();
		attemptsByUsername.invalidate(key(username));
	}

	/** The password could not be checked (e.g. the database is down): the attempt does not count. */
	public void cancelAttempt(String username) {
		releaseInWindow();
		attemptsByUsername.asMap().computeIfPresent(key(username), (normalizedUsername, existing) ->
				existing.started() > 0 ? new Attempts(existing.started() - 1, existing.lockedUntil()) : existing);
	}

	private synchronized void reserveInWindow(Instant now, boolean hasEarlierAttempts) {
		if (!now.isBefore(windowStart.plus(WINDOW))) {
			windowStart = now;
			attemptsInWindow = 0;
			attackLogged = false;
		}
		if (attemptsInWindow >= maxFailedLoginsPerMinute) {
			if (!attackLogged) {
				attackLogged = true;
				log.warn("More than {} failed password sign-ins in a minute: usernames with failed attempts wait for the next minute",
						maxFailedLoginsPerMinute);
			}
			if (hasEarlierAttempts) {
				throw new LoginBlockedException(LoginBlockedException.TOO_MANY_ATTEMPTS, Duration.between(now, windowStart.plus(WINDOW)));
			}
		}
		attemptsInWindow++;
	}

	// Successful or cancelled sign-ins do not count towards the window; across a window boundary this may free a
	// slot of the new window early, which only ever errs by one attempt
	private synchronized void releaseInWindow() {
		if (attemptsInWindow > 0) {
			attemptsInWindow--;
		}
	}

	private static String key(String username) {
		return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
	}

	// The username comes from the client: keep it on one log line and short
	private static String printable(String username) {
		String normalized = key(username).replaceAll("\\p{Cntrl}", "?");
		return normalized.length() > MAX_LOGGED_USERNAME_LENGTH
				? normalized.substring(0, MAX_LOGGED_USERNAME_LENGTH) + "..."
				: normalized;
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
