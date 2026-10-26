package com.pm.course.backend.integration.sdu;

import com.pm.course.backend.config.SduProperties;
import com.pm.course.backend.integration.sdu.dto.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.SocketTimeoutException;
import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Server-side client for SDU Platform: the OAuth token/revoke endpoints and the read-only integration API.
 * Every data call reads live from SDU, so calls can take long; access tokens are never logged.
 */
@Slf4j
@Component
public class SduApiClient {

	private static final String API = "/api/integrations/v1";
	private static final int MAX_ATTEMPTS = 3;
	private static final Duration MAX_RETRY_DELAY = Duration.ofSeconds(15);
	private static final double JITTER_RATIO = 0.2;
	private static final Pattern OAUTH_ERROR = Pattern.compile("\"error\"\\s*:\\s*\"([a-z_]+)\"");

	private final SduProperties properties;
	private final RestClient restClient;

	@Autowired
	public SduApiClient(SduProperties properties) {
		this(properties, RestClient.builder().requestFactory(defaultRequestFactory()));
	}

	public SduApiClient(SduProperties properties, RestClient.Builder builder) {
		this.properties = properties;
		this.restClient = builder.baseUrl(properties.baseUrl()).build();
	}

	private static JdkClientHttpRequestFactory defaultRequestFactory() {
		HttpClient httpClient = HttpClient.newBuilder()
				.connectTimeout(Duration.ofSeconds(10))
				.followRedirects(HttpClient.Redirect.NEVER)
				.build();
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
		// SDU reads have a 90 second upstream budget
		factory.setReadTimeout(Duration.ofSeconds(100));
		return factory;
	}

	public String buildAuthorizeUrl(String state, String codeChallenge) {
		return UriComponentsBuilder.fromUriString(properties.baseUrl())
				.path("/oauth/authorize")
				.queryParam("response_type", "code")
				.queryParam("client_id", properties.clientId())
				.queryParam("redirect_uri", properties.redirectUri())
				.queryParam("scope", properties.scopes())
				.queryParam("state", state)
				.queryParam("code_challenge", codeChallenge)
				.queryParam("code_challenge_method", "S256")
				.encode()
				.toUriString();
	}

	/**
	 * Exchanges an authorization code once. Codes are single use, so this is never retried.
	 */
	public SduTokenResponse exchangeCode(String code, String codeVerifier) {
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("grant_type", "authorization_code");
		form.add("code", code);
		form.add("client_id", properties.clientId());
		form.add("redirect_uri", properties.redirectUri());
		form.add("code_verifier", codeVerifier);

		SduTokenResponse token;
		try {
			token = call("token exchange", () -> restClient.post()
					.uri("/oauth/token")
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.accept(MediaType.APPLICATION_JSON)
					.body(form)
					.retrieve()
					.body(SduTokenResponse.class));
		} catch (SduRetryableException e) {
			throw e.getCause();
		}

		if (token == null || token.accessToken() == null || token.accessToken().isBlank()) {
			throw new SduApiException(SduApiException.Reason.OAUTH_ERROR, 200, "invalid_token_response",
					"SDU token endpoint returned no access token");
		}
		return token;
	}

	/**
	 * Revokes a token. SDU answers 200 even for unknown or already revoked tokens.
	 */
	public void revoke(String accessToken) {
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("token", accessToken);
		withRetry("revoke", () -> call("revoke", () -> restClient.post()
				.uri("/oauth/revoke")
				.contentType(MediaType.APPLICATION_FORM_URLENCODED)
				.body(form)
				.retrieve()
				.toBodilessEntity()));
	}

	public SduProfile getProfile(String accessToken) {
		return get(accessToken, API + "/profile", SduProfile.class);
	}

	public SduAcademicProfile getAcademicProfile(String accessToken) {
		return get(accessToken, API + "/profile/academic", SduAcademicProfile.class);
	}

	public SduPeriodsResponse getGradePeriods(String accessToken) {
		return get(accessToken, API + "/grades/periods", SduPeriodsResponse.class);
	}

	public SduPeriodsResponse getAttendancePeriods(String accessToken) {
		return get(accessToken, API + "/attendance/periods", SduPeriodsResponse.class);
	}

	/**
	 * Grades of one period, or of every period SDU offers when year and term are null.
	 */
	public SduGradesResponse getGrades(String accessToken, Integer year, Integer term) {
		return get(accessToken, withPeriod(API + "/grades", year, term), SduGradesResponse.class);
	}

	public SduAttendanceResponse getAttendance(String accessToken, Integer year, Integer term) {
		return get(accessToken, withPeriod(API + "/attendance", year, term), SduAttendanceResponse.class);
	}

	/**
	 * Schedule of the current academic term.
	 */
	public SduScheduleResponse getSchedule(String accessToken) {
		return get(accessToken, API + "/schedule", SduScheduleResponse.class);
	}

	public SduCoursesResponse getTranscript(String accessToken) {
		return get(accessToken, API + "/transcript", SduCoursesResponse.class);
	}

	public SduCoursesResponse getCurriculum(String accessToken) {
		return get(accessToken, API + "/courses", SduCoursesResponse.class);
	}

	private static String withPeriod(String path, Integer year, Integer term) {
		// SDU answers 422 unless year and term are given together
		if (year == null || term == null) {
			return path;
		}
		return path + "?year=" + year + "&term=" + term;
	}

	private <T> T get(String accessToken, String uri, Class<T> type) {
		return withRetry(uri, () -> call(uri, () -> restClient.get()
				.uri(uri)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
				.accept(MediaType.APPLICATION_JSON)
				.retrieve()
				.body(type)));
	}

	/**
	 * Bounded retries for 429/5xx and network failures only.
	 */
	private <T> T withRetry(String operation, Supplier<T> action) {
		for (int attempt = 1; ; attempt++) {
			try {
				return action.get();
			} catch (SduRetryableException e) {
				if (attempt >= MAX_ATTEMPTS) {
					throw e.getCause();
				}
				Duration delay = e.retryAfter != null ? e.retryAfter : jitter(exponentialBackoff(attempt));
				if (delay.compareTo(MAX_RETRY_DELAY) > 0) {
					delay = MAX_RETRY_DELAY;
				}
				log.warn("SDU {} failed with status {}, retrying in {}ms (attempt {}/{})",
						operation, e.getCause().getStatus(), delay.toMillis(), attempt, MAX_ATTEMPTS);
				sleep(delay);
			}
		}
	}

	private static Duration exponentialBackoff(int attempt) {
		return Duration.ofSeconds(2L << (attempt - 1));
	}

	/**
	 * +/-20% jitter so students retrying at the same time don't all hit SDU again together.
	 */
	protected Duration jitter(Duration base) {
		double factor = 1 + ThreadLocalRandom.current().nextDouble(-JITTER_RATIO, JITTER_RATIO);
		return Duration.ofMillis(Math.round(base.toMillis() * factor));
	}

	protected void sleep(Duration delay) {
		try {
			Thread.sleep(delay);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new SduApiException(SduApiException.Reason.UPSTREAM, 0, "interrupted", "Interrupted while waiting to retry");
		}
	}

	private <T> T call(String operation, Supplier<T> action) {
		try {
			return action.get();
		} catch (RestClientResponseException e) {
			throw translate(operation, e);
		} catch (ResourceAccessException e) {
			String code = isTimeout(e) ? "timeout" : "sdu_unavailable";
			throw new SduRetryableException(new SduApiException(SduApiException.Reason.UPSTREAM, 0, code,
					"SDU " + operation + " is unreachable: " + e.getMessage(), e), null);
		} catch (RestClientException e) {
			throw new SduApiException(SduApiException.Reason.UPSTREAM, 0, "invalid_response",
					"SDU " + operation + " returned an unreadable response", e);
		}
	}

	private RuntimeException translate(String operation, RestClientResponseException e) {
		int status = e.getStatusCode().value();
		String body = e.getResponseBodyAsString();
		String message = "SDU " + operation + " failed with status " + status;

		return switch (status) {
			case 400 -> {
				String oauthError = oauthError(body);
				yield oauthError != null
						? new SduApiException(SduApiException.Reason.OAUTH_ERROR, status, oauthError, message + ": " + oauthError)
						: new SduApiException(SduApiException.Reason.INVALID_REQUEST, status, "bad_request", message);
			}
			case 401 -> new SduApiException(SduApiException.Reason.UNAUTHORIZED, status, "unauthorized", message);
			case 403 -> new SduApiException(SduApiException.Reason.FORBIDDEN, status, "forbidden", message);
			case 404 -> new SduApiException(SduApiException.Reason.NOT_FOUND, status, "not_found", message);
			case 409 -> {
				String code = body.contains("sdu_2fa_required") ? "sdu_2fa_required" : "sdu_reconnect_required";
				yield new SduApiException(SduApiException.Reason.RECONNECT_REQUIRED, status, code, message);
			}
			case 422 -> new SduApiException(SduApiException.Reason.INVALID_REQUEST, status, "invalid_parameters", message);
			case 429, 500, 502, 503, 504 -> new SduRetryableException(
					new SduApiException(SduApiException.Reason.UPSTREAM, status, upstreamCode(status), message + bodyExcerpt(body)),
					retryAfter(e.getResponseHeaders()));
			default -> new SduApiException(SduApiException.Reason.UPSTREAM, status, "upstream_error", message);
		};
	}

	/**
	 * The final, stable failure code the sync stores once retries are exhausted.
	 */
	private static String upstreamCode(int status) {
		return switch (status) {
			case 429 -> "rate_limited";
			case 504 -> "timeout";
			default -> "sdu_unavailable";
		};
	}

	/**
	 * The start of SDU's error body, which says why it failed; error bodies never carry tokens.
	 */
	private static String bodyExcerpt(String body) {
		if (body == null || body.isBlank()) {
			return "";
		}
		String text = body.strip().replaceAll("\\s+", " ");
		return ": " + (text.length() > 300 ? text.substring(0, 300) + "..." : text);
	}

	private static boolean isTimeout(Throwable e) {
		for (Throwable cause = e; cause != null; cause = cause.getCause()) {
			if (cause instanceof HttpTimeoutException || cause instanceof SocketTimeoutException) {
				return true;
			}
		}
		return false;
	}

	private static String oauthError(String body) {
		if (body == null) {
			return null;
		}
		Matcher matcher = OAUTH_ERROR.matcher(body);
		return matcher.find() ? matcher.group(1) : null;
	}

	private static Duration retryAfter(HttpHeaders headers) {
		if (headers == null) {
			return null;
		}
		String value = headers.getFirst(HttpHeaders.RETRY_AFTER);
		if (value == null) {
			return null;
		}
		try {
			return Duration.ofSeconds(Long.parseLong(value.trim()));
		} catch (NumberFormatException e) {
			return null;
		}
	}

	/**
	 * Internal marker for failures worth retrying; callers only ever see the wrapped {@link SduApiException}.
	 */
	private static final class SduRetryableException extends RuntimeException {

		private final transient Duration retryAfter;

		private SduRetryableException(SduApiException cause, Duration retryAfter) {
			super(cause.getMessage(), cause, false, false);
			this.retryAfter = retryAfter;
		}

		@Override
		public synchronized SduApiException getCause() {
			return (SduApiException) super.getCause();
		}

	}

}
