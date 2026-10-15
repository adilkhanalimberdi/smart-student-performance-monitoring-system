package com.pm.course.backend.integration.sdu;

import com.pm.course.backend.integration.sdu.dto.SduGradesResponse;
import com.pm.course.backend.integration.sdu.dto.SduProfile;
import com.pm.course.backend.integration.sdu.dto.SduTokenResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class SduApiClientTest {

	private MockRestServiceServer server;
	private SduApiClient client;
	private final List<Duration> sleeps = new ArrayList<>();

	@BeforeEach
	void setUp() {
		RestClient.Builder builder = RestClient.builder();
		server = MockRestServiceServer.bindTo(builder).build();
		client = new SduApiClient(SduTestFixtures.properties(), builder) {
			@Override
			protected void sleep(Duration delay) {
				sleeps.add(delay);
			}

			@Override
			protected Duration jitter(Duration base) {
				// Deterministic for most tests; exponentialBackoff_appliesUpToTwentyPercentJitter checks the real jitter.
				return base;
			}
		};
	}

	@Test
	void buildAuthorizeUrl_containsPkceAndExactRedirect() {
		String url = client.buildAuthorizeUrl("state-1", "challenge-1");
		var params = UriComponentsBuilder.fromUriString(url).build().getQueryParams();

		assertThat(url).startsWith(SduTestFixtures.BASE_URL + "/oauth/authorize?");
		assertThat(params.getFirst("response_type")).isEqualTo("code");
		assertThat(params.getFirst("client_id")).isEqualTo(SduTestFixtures.CLIENT_ID);
		assertThat(params.getFirst("code_challenge_method")).isEqualTo("S256");
		assertThat(params.getFirst("code_challenge")).isEqualTo("challenge-1");
		assertThat(params.getFirst("state")).isEqualTo("state-1");
		assertThat(url).contains("redirect_uri=http://localhost:8080/api/v1/auth/sdu/callback");
		assertThat(url).contains("scope=profile:read%20schedule:read");
	}

	@Test
	void exchangeCode_postsFormWithVerifier() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/oauth/token"))
				.andExpect(method(HttpMethod.POST))
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_FORM_URLENCODED))
				.andExpect(content().formDataContains(java.util.Map.of(
						"grant_type", "authorization_code",
						"code", "the-code",
						"client_id", SduTestFixtures.CLIENT_ID,
						"redirect_uri", SduTestFixtures.REDIRECT_URI,
						"code_verifier", "the-verifier")))
				.andRespond(withSuccess("""
						{"access_token":"jwt-token","token_type":"Bearer","expires_in":2592000,"scope":"profile:read"}
						""", MediaType.APPLICATION_JSON));

		SduTokenResponse token = client.exchangeCode("the-code", "the-verifier");

		assertThat(token.accessToken()).isEqualTo("jwt-token");
		assertThat(token.expiresIn()).isEqualTo(2592000L);
		assertThat(token.toString()).doesNotContain("jwt-token");
		server.verify();
	}

	@Test
	void exchangeCode_invalidGrant_isOAuthError() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/oauth/token"))
				.andRespond(withBadRequest().contentType(MediaType.APPLICATION_JSON).body("{\"error\":\"invalid_grant\"}"));

		assertThatThrownBy(() -> client.exchangeCode("code", "wrong-verifier"))
				.isInstanceOfSatisfying(SduApiException.class, e -> {
					assertThat(e.getReason()).isEqualTo(SduApiException.Reason.OAUTH_ERROR);
					assertThat(e.getCode()).isEqualTo("invalid_grant");
				});
	}

	@Test
	void getProfile_sendsBearerToken() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer tok"))
				.andRespond(withSuccess("""
						{"source":"live_sdu","fetched_at":"2026-10-01T08:00:00Z","student_id":"240000001","fullname":"Example Student","email":"student@example.edu"}
						""", MediaType.APPLICATION_JSON));

		SduProfile profile = client.getProfile("tok");

		assertThat(SduValues.text(profile.studentId())).isEqualTo("240000001");
		assertThat(profile.fullname()).isEqualTo("Example Student");
	}

	@Test
	void getGrades_withPeriod_sendsYearAndTermTogether() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/grades?year=2026&term=1"))
				.andRespond(withSuccess("""
						{"source":"live_sdu","fetched_at":"2026-10-01T08:00:00Z","grades":[{"lesson":"INF 202","year":2026,"term":1,"grade":"78.5","letter_grade":"B+","credits":5}]}
						""", MediaType.APPLICATION_JSON));

		SduGradesResponse grades = client.getGrades("tok", 2026, 1);

		assertThat(grades.grades()).hasSize(1);
		assertThat(SduValues.decimal(grades.grades().getFirst().grade())).isEqualByComparingTo("78.50");
	}

	@Test
	void unauthorized_isClassified() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.UNAUTHORIZED));

		assertThatThrownBy(() -> client.getProfile("expired"))
				.isInstanceOfSatisfying(SduApiException.class,
						e -> assertThat(e.getReason()).isEqualTo(SduApiException.Reason.UNAUTHORIZED));
	}

	@Test
	void conflict2fa_meansReconnect() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/schedule"))
				.andRespond(withStatus(HttpStatus.CONFLICT).contentType(MediaType.APPLICATION_JSON)
						.body("{\"detail\":{\"code\":\"sdu_2fa_required\"}}"));

		assertThatThrownBy(() -> client.getSchedule("tok"))
				.isInstanceOfSatisfying(SduApiException.class, e -> {
					assertThat(e.getReason()).isEqualTo(SduApiException.Reason.RECONNECT_REQUIRED);
					assertThat(e.getCode()).isEqualTo("sdu_2fa_required");
				});
	}

	@Test
	void badGateway_isRetriedThenSucceeds() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.BAD_GATEWAY));
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).header(HttpHeaders.RETRY_AFTER, "7"));
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withSuccess("{\"student_id\":\"1\"}", MediaType.APPLICATION_JSON));

		SduProfile profile = client.getProfile("tok");

		assertThat(SduValues.text(profile.studentId())).isEqualTo("1");
		// First delay is exponential backoff (no jitter in this test client); the second is the honoured Retry-After.
		assertThat(sleeps).containsExactly(Duration.ofSeconds(2), Duration.ofSeconds(7));
		server.verify();
	}

	@Test
	void internalServerError_isRetriedThenSucceeds() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withSuccess("{\"student_id\":\"1\"}", MediaType.APPLICATION_JSON));

		SduProfile profile = client.getProfile("tok");

		assertThat(SduValues.text(profile.studentId())).isEqualTo("1");
		assertThat(sleeps).containsExactly(Duration.ofSeconds(2), Duration.ofSeconds(4));
		server.verify();
	}

	@Test
	void gatewayTimeout_givesUpAfterThreeAttempts() {
		for (int i = 0; i < 3; i++) {
			server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/transcript"))
					.andRespond(withStatus(HttpStatus.GATEWAY_TIMEOUT));
		}

		assertThatThrownBy(() -> client.getTranscript("tok"))
				.isInstanceOfSatisfying(SduApiException.class, e -> {
					assertThat(e.getReason()).isEqualTo(SduApiException.Reason.UPSTREAM);
					assertThat(e.getCode()).isEqualTo("timeout");
				});
		server.verify();
	}

	@Test
	void otherFiveHundreds_areClassifiedAsSduUnavailable() {
		for (int i = 0; i < 3; i++) {
			server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/transcript"))
					.andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
		}

		assertThatThrownBy(() -> client.getTranscript("tok"))
				.isInstanceOfSatisfying(SduApiException.class, e -> {
					assertThat(e.getReason()).isEqualTo(SduApiException.Reason.UPSTREAM);
					assertThat(e.getCode()).isEqualTo("sdu_unavailable");
				});
		server.verify();
	}

	@Test
	void retryAfter_beyondCap_isCappedAtFifteenSeconds() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).header(HttpHeaders.RETRY_AFTER, "30"));
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withSuccess("{\"student_id\":\"1\"}", MediaType.APPLICATION_JSON));

		client.getProfile("tok");

		assertThat(sleeps).containsExactly(Duration.ofSeconds(15));
		server.verify();
	}

	@Test
	void unauthorized_isNotRetried() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.UNAUTHORIZED));

		assertThatThrownBy(() -> client.getProfile("expired")).isInstanceOf(SduApiException.class);
		assertThat(sleeps).isEmpty();
		server.verify();
	}

	@Test
	void conflict_isNotRetried() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/schedule"))
				.andRespond(withStatus(HttpStatus.CONFLICT));

		assertThatThrownBy(() -> client.getSchedule("tok")).isInstanceOf(SduApiException.class);
		assertThat(sleeps).isEmpty();
		server.verify();
	}

	@Test
	void forbidden_isNotRetried() {
		server.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/transcript"))
				.andRespond(withStatus(HttpStatus.FORBIDDEN));

		assertThatThrownBy(() -> client.getTranscript("tok"))
				.isInstanceOfSatisfying(SduApiException.class,
						e -> assertThat(e.getReason()).isEqualTo(SduApiException.Reason.FORBIDDEN));
		assertThat(sleeps).isEmpty();
		server.verify();
	}

	@Test
	void exponentialBackoff_appliesUpToTwentyPercentJitter() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer jitterServer = MockRestServiceServer.bindTo(builder).build();
		List<Duration> jitterSleeps = new ArrayList<>();
		SduApiClient jitterClient = new SduApiClient(SduTestFixtures.properties(), builder) {
			@Override
			protected void sleep(Duration delay) {
				jitterSleeps.add(delay);
			}
		};
		jitterServer.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withStatus(HttpStatus.BAD_GATEWAY));
		jitterServer.expect(requestTo(SduTestFixtures.BASE_URL + "/api/integrations/v1/profile"))
				.andRespond(withSuccess("{\"student_id\":\"1\"}", MediaType.APPLICATION_JSON));

		jitterClient.getProfile("tok");

		assertThat(jitterSleeps).hasSize(1);
		assertThat(jitterSleeps.getFirst()).isBetween(Duration.ofMillis(1600), Duration.ofMillis(2400));
	}

}
