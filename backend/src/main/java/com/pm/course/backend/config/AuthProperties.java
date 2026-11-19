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
		if (maxFailedAttempts == null || maxFailedAttempts < 1) {
			maxFailedAttempts = 5;
		}
		if (lockoutDuration == null || lockoutDuration.isNegative() || lockoutDuration.isZero()) {
			lockoutDuration = Duration.ofMinutes(15);
		}
		if (maxFailedLoginsPerMinute == null || maxFailedLoginsPerMinute < 1) {
			maxFailedLoginsPerMinute = 30;
		}
	}

}
