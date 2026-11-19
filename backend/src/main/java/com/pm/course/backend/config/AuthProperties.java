package com.pm.course.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Protection of the username + password sign-in against password guessing.
 *
 * @param maxFailedAttempts        consecutive failed sign-ins after which a username is locked
 * @param lockoutDuration          how long a locked username stays locked
 * @param maxFailedLoginsPerMinute failed sign-ins over all usernames per minute after which every password
 *                                 sign-in waits for the next minute (stops guessing one password across many
 *                                 usernames)
 */
@ConfigurationProperties(prefix = "app.auth")
public record AuthProperties(
		Integer maxFailedAttempts,
		Duration lockoutDuration,
		Integer maxFailedLoginsPerMinute
) {

	public AuthProperties {
		maxFailedAttempts = maxFailedAttempts == null ? 5 : requirePositive("max-failed-attempts", maxFailedAttempts);
		maxFailedLoginsPerMinute = maxFailedLoginsPerMinute == null
				? 30
				: requirePositive("max-failed-logins-per-minute", maxFailedLoginsPerMinute);
		if (lockoutDuration == null) {
			lockoutDuration = Duration.ofMinutes(15);
		} else if (lockoutDuration.isNegative() || lockoutDuration.isZero()) {
			throw new IllegalArgumentException("app.auth.lockout-duration must be positive, was " + lockoutDuration);
		}
	}

	// A wrong value must stop the startup instead of silently weakening or disabling the protection
	private static int requirePositive(String name, int value) {
		if (value < 1) {
			throw new IllegalArgumentException("app.auth." + name + " must be at least 1, was " + value);
		}
		return value;
	}

}
