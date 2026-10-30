package com.pm.course.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Connect SDU (SDU Platform OAuth 2.0 + PKCE) settings.
 *
 * @param baseUrl             SDU Platform API origin, e.g. https://api-sdu.alimberdi.tech
 * @param clientId            client_id issued once by POST /oauth/clients
 * @param redirectUri         exact callback URL registered for the client
 * @param scopes              space-separated scopes, identical to the registered ones
 * @param frontendCompleteUrl SPA page that finishes sign-in with the one-time login code
 * @param tokenEncryptionKey  base64 AES-256 key used to encrypt SDU access tokens at rest
 * @param attemptTtl          lifetime of an authorization attempt (state + PKCE verifier)
 * @param loginCodeTtl        lifetime of the one-time login code handed to the SPA
 * @param secureCookie        whether the attempt-binding cookie is sent over HTTPS only
 * @param syncCron            schedule of the nightly sync of every connected student
 * @param syncZone            time zone of {@code syncCron}
 * @param manualSyncCooldown  minimum time between two syncs a student starts by hand
 * @param syncConcurrency     SDU requests one student's sync may have in flight at once
 * @param syncDeadline        how long one student's sync may run before unstarted requests are abandoned;
 *                            the datasets that did not get to run fail with {@code deadline_exceeded}
 */
@ConfigurationProperties(prefix = "app.sdu")
public record SduProperties(
		String baseUrl,
		String clientId,
		String redirectUri,
		String scopes,
		String frontendCompleteUrl,
		String tokenEncryptionKey,
		Duration attemptTtl,
		Duration loginCodeTtl,
		boolean secureCookie,
		String syncCron,
		String syncZone,
		Duration manualSyncCooldown,
		Integer syncConcurrency,
		Duration syncDeadline
) {

	public SduProperties {
		if (baseUrl == null || baseUrl.isBlank()) {
			baseUrl = "https://api-sdu.alimberdi.tech";
		}
		if (scopes == null || scopes.isBlank()) {
			scopes = "profile:read schedule:read grades-attendance:read academic-profile:read transcript:read courses:read";
		}
		if (attemptTtl == null) {
			attemptTtl = Duration.ofMinutes(10);
		}
		if (loginCodeTtl == null) {
			loginCodeTtl = Duration.ofSeconds(60);
		}
		if (syncCron == null || syncCron.isBlank()) {
			syncCron = "0 0 3 * * *";
		}
		if (syncZone == null || syncZone.isBlank()) {
			syncZone = "Asia/Almaty";
		}
		if (manualSyncCooldown == null) {
			manualSyncCooldown = Duration.ofMinutes(2);
		}
		if (syncConcurrency == null || syncConcurrency < 1) {
			syncConcurrency = 4;
		}
		if (syncDeadline == null) {
			syncDeadline = Duration.ofMinutes(8);
		}
	}

}
