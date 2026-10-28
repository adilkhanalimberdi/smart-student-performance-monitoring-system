package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.integration.sdu.PkceUtil;
import com.pm.course.backend.integration.sdu.SduApiClient;
import com.pm.course.backend.integration.sdu.SduApiException;
import com.pm.course.backend.integration.sdu.SduTestFixtures;
import com.pm.course.backend.integration.sdu.TokenCipher;
import com.pm.course.backend.integration.sdu.dto.SduProfile;
import com.pm.course.backend.integration.sdu.dto.SduTokenResponse;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.impl.JwtService;
import com.pm.course.backend.service.impl.SduAuthServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Connect SDU callback handling against a mocked provider; no real SDU credentials are used.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SduAuthServiceTest {

	@Mock
	private SduApiClient sduApiClient;
	@Mock
	private PlatformTransactionManager transactionManager;
	@Mock
	private SduAuthAttemptRepository attemptRepository;
	@Mock
	private SduLoginCodeRepository loginCodeRepository;
	@Mock
	private SduConnectionRepository connectionRepository;
	@Mock
	private UserRepository userRepository;
	@Mock
	private StudentProfileRepository studentProfileRepository;
	@Mock
	private JwtService jwtService;
	@Mock
	private RefreshTokenService refreshTokenService;
	@Mock
	private SduSyncService sduSyncService;
	@Mock
	private SduSyncDatasetRepository sduSyncDatasetRepository;

	private final TokenCipher tokenCipher = new TokenCipher(SduTestFixtures.properties());
	private final Map<String, SduAuthAttempt> attempts = new HashMap<>();
	private final Map<String, SduLoginCode> loginCodes = new HashMap<>();
	private final Map<String, User> usersByStudentId = new HashMap<>();
	private final Map<UUID, User> usersById = new HashMap<>();
	private final Map<UUID, SduConnection> connections = new HashMap<>();

	private SduAuthServiceImpl service;

	@BeforeEach
	void setUp() {
		service = new SduAuthServiceImpl(SduTestFixtures.properties(), sduApiClient, tokenCipher,
				new TransactionTemplate(transactionManager), attemptRepository, loginCodeRepository, connectionRepository,
				userRepository, studentProfileRepository, jwtService, refreshTokenService, sduSyncService, sduSyncDatasetRepository);

		when(sduSyncDatasetRepository.findByIdStudentId(any())).thenReturn(List.of());

		when(sduApiClient.buildAuthorizeUrl(anyString(), anyString()))
				.thenAnswer(inv -> SduTestFixtures.BASE_URL + "/oauth/authorize?state=" + inv.getArgument(0)
						+ "&code_challenge=" + inv.getArgument(1));

		when(attemptRepository.save(any())).thenAnswer(inv -> {
			SduAuthAttempt a = inv.getArgument(0);
			attempts.put(a.getStateHash(), a);
			return a;
		});
		when(attemptRepository.findForUpdate(anyString())).thenAnswer(inv -> Optional.ofNullable(attempts.get((String) inv.getArgument(0))));

		when(loginCodeRepository.save(any())).thenAnswer(inv -> {
			SduLoginCode c = inv.getArgument(0);
			loginCodes.put(c.getCodeHash(), c);
			return c;
		});
		when(loginCodeRepository.findForUpdate(anyString())).thenAnswer(inv -> Optional.ofNullable(loginCodes.get((String) inv.getArgument(0))));

		when(userRepository.findBySduStudentId(anyString())).thenAnswer(inv -> Optional.ofNullable(usersByStudentId.get((String) inv.getArgument(0))));
		when(userRepository.findById(any())).thenAnswer(inv -> Optional.ofNullable(usersById.get((UUID) inv.getArgument(0))));
		when(userRepository.save(any())).thenAnswer(inv -> {
			User u = inv.getArgument(0);
			if (u.getId() == null) {
				u.setId(UUID.randomUUID());
			}
			usersById.put(u.getId(), u);
			usersByStudentId.put(u.getSduStudentId(), u);
			return u;
		});

		when(connectionRepository.findById(any())).thenAnswer(inv -> Optional.ofNullable(connections.get((UUID) inv.getArgument(0))));
		when(connectionRepository.save(any())).thenAnswer(inv -> {
			SduConnection c = inv.getArgument(0);
			UUID id = c.getUserId() != null ? c.getUserId() : c.getUser().getId();
			c.setUserId(id);
			connections.put(id, c);
			return c;
		});

		when(jwtService.generateToken(any())).thenAnswer(inv -> "jwt-for-" + ((User) inv.getArgument(0)).getUsername());
		when(refreshTokenService.generate(any())).thenAnswer(inv -> RefreshToken.builder().token("refresh").build());
	}

	private record Started(String state, String binding) {}

	private Started start() {
		SduAuthService.AuthorizationStart start = service.startAuthorization();
		String state = UriComponentsBuilder.fromUriString(start.authorizeUrl()).build().getQueryParams().getFirst("state");
		return new Started(state, start.browserBinding());
	}

	private void provider(String code, String accessToken, String studentId, String name) {
		when(sduApiClient.exchangeCode(eq(code), anyString()))
				.thenReturn(new SduTokenResponse(accessToken, "Bearer", 2592000L, "profile:read"));
		when(sduApiClient.getProfile(accessToken))
				.thenReturn(new SduProfile(studentId, name, studentId + "@stu.sdu.edu.kz", "2026-10-01T08:00:00Z"));
	}

	private static Map<String, String> query(String url) {
		return UriComponentsBuilder.fromUriString(url).build().getQueryParams().toSingleValueMap();
	}

	@Test
	void startAuthorization_storesOnlyHashesAndUsesS256Challenge() {
		Started started = start();

		SduAuthAttempt attempt = attempts.get(PkceUtil.sha256Hex(started.state()));
		assertThat(attempt).isNotNull();
		assertThat(attempt.getBrowserBindingHash()).isEqualTo(PkceUtil.sha256Hex(started.binding()));
		verify(sduApiClient).buildAuthorizeUrl(started.state(), PkceUtil.codeChallenge(attempt.getCodeVerifier()));
	}

	@Test
	void successfulCallback_createsStudent_storesEncryptedToken_andIssuesOneTimeCode() {
		provider("code-1", "sdu-token-1", "240000001", "Example Student");
		Started started = start();

		String redirect = service.handleCallback(started.state(), "code-1", null, started.binding());

		Map<String, String> params = query(redirect);
		assertThat(redirect).startsWith(SduTestFixtures.FRONTEND_URL);
		assertThat(params).containsKey("code").doesNotContainKey("error");
		assertThat(redirect).doesNotContain("sdu-token-1");

		User student = usersByStudentId.get("240000001");
		assertThat(student.getRole()).isEqualTo(UserRole.STUDENT);
		assertThat(student.getPassword()).isNull();
		SduConnection connection = connections.get(student.getId());
		assertThat(connection.getStatus()).isEqualTo(SduConnectionStatus.CONNECTED);
		assertThat(connection.getAccessTokenEnc()).isNotEqualTo("sdu-token-1");
		assertThat(tokenCipher.decrypt(connection.getAccessTokenEnc())).isEqualTo("sdu-token-1");
		verify(studentProfileRepository).save(any(StudentProfile.class));
		verify(sduSyncService).syncAsync(student.getId(), SyncMode.FULL);

		AuthResponse auth = service.exchangeLoginCode(params.get("code"));
		assertThat(auth.accessToken()).isEqualTo("jwt-for-240000001");
		assertThatThrownBy(() -> service.exchangeLoginCode(params.get("code")))
				.isInstanceOf(BadCredentialsException.class);
	}

	@Test
	void deniedConsent_returnsAccessDenied_andNeverExchanges() {
		Started started = start();

		String redirect = service.handleCallback(started.state(), null, "access_denied", started.binding());

		assertThat(query(redirect)).containsEntry("error", "access_denied");
		verify(sduApiClient, never()).exchangeCode(any(), any());
	}

	@Test
	void missingOrUnknownState_isRejectedBeforeLookingAtCode() {
		start();

		assertThat(query(service.handleCallback(null, "code", null, "binding"))).containsEntry("error", "invalid_state");
		assertThat(query(service.handleCallback("forged", "code", null, "binding"))).containsEntry("error", "invalid_state");
		verify(sduApiClient, never()).exchangeCode(any(), any());
	}

	@Test
	void stateFromAnotherBrowser_isRejected() {
		Started started = start();

		String redirect = service.handleCallback(started.state(), "code", null, "someone-elses-cookie");

		assertThat(query(redirect)).containsEntry("error", "invalid_state");
		verify(sduApiClient, never()).exchangeCode(any(), any());
	}

	@Test
	void replayedAttempt_isRejected() {
		provider("code-1", "sdu-token-1", "240000001", "Example Student");
		Started started = start();
		service.handleCallback(started.state(), "code-1", null, started.binding());

		String replay = service.handleCallback(started.state(), "code-1", null, started.binding());

		assertThat(query(replay)).containsEntry("error", "invalid_state");
		verify(sduApiClient, times(1)).exchangeCode(any(), any());
	}

	@Test
	void expiredAttempt_isRejected() {
		Started started = start();
		attempts.get(PkceUtil.sha256Hex(started.state())).setExpiresAt(Instant.now().minusSeconds(1));

		String redirect = service.handleCallback(started.state(), "code", null, started.binding());

		assertThat(query(redirect)).containsEntry("error", "expired");
		verify(sduApiClient, never()).exchangeCode(any(), any());
	}

	@Test
	void wrongPkceVerifier_providerRejectsExchange() {
		when(sduApiClient.exchangeCode(any(), any()))
				.thenThrow(new SduApiException(SduApiException.Reason.OAUTH_ERROR, 400, "invalid_grant", "invalid_grant"));
		Started started = start();

		String redirect = service.handleCallback(started.state(), "code", null, started.binding());

		assertThat(query(redirect)).containsEntry("error", "exchange_failed");
		assertThat(usersById).isEmpty();
	}

	@Test
	void twoStudents_getSeparateAccountsAndTokens() {
		provider("code-a", "token-a", "240000001", "Student A");
		provider("code-b", "token-b", "240000002", "Student B");

		Started a = start();
		Started b = start();
		service.handleCallback(a.state(), "code-a", null, a.binding());
		service.handleCallback(b.state(), "code-b", null, b.binding());

		User studentA = usersByStudentId.get("240000001");
		User studentB = usersByStudentId.get("240000002");
		assertThat(studentA.getId()).isNotEqualTo(studentB.getId());
		assertThat(tokenCipher.decrypt(connections.get(studentA.getId()).getAccessTokenEnc())).isEqualTo("token-a");
		assertThat(tokenCipher.decrypt(connections.get(studentB.getId()).getAccessTokenEnc())).isEqualTo("token-b");
	}

	@Test
	void returningStudent_reusesAccount_andGetsQuickSync() {
		provider("code-1", "token-1", "240000001", "Example Student");
		Started first = start();
		service.handleCallback(first.state(), "code-1", null, first.binding());
		User student = usersByStudentId.get("240000001");
		connections.get(student.getId()).setLastSuccessAt(Instant.now());

		provider("code-2", "token-2", "240000001", "Example Student");
		Started second = start();
		service.handleCallback(second.state(), "code-2", null, second.binding());

		assertThat(usersById).hasSize(1);
		assertThat(tokenCipher.decrypt(connections.get(student.getId()).getAccessTokenEnc())).isEqualTo("token-2");
		verify(sduSyncService).syncAsync(student.getId(), SyncMode.QUICK);
	}

	@Test
	void deactivatedStudent_cannotSignIn() {
		provider("code-1", "token-1", "240000001", "Example Student");
		User blocked = User.builder()
				.id(UUID.randomUUID())
				.username("240000001")
				.sduStudentId("240000001")
				.fullName("Example Student")
				.role(UserRole.STUDENT)
				.isActive(false)
				.build();
		usersByStudentId.put("240000001", blocked);
		usersById.put(blocked.getId(), blocked);
		Started started = start();

		String redirect = service.handleCallback(started.state(), "code-1", null, started.binding());

		assertThat(query(redirect)).containsEntry("error", "account_disabled");
		assertThat(loginCodes).isEmpty();
	}

	@Test
	void disconnect_revokesAndForgetsToken_evenIfRevokeFails() {
		UUID studentId = UUID.randomUUID();
		connections.put(studentId, SduConnection.builder()
				.userId(studentId)
				.accessTokenEnc(tokenCipher.encrypt("live-token"))
				.status(SduConnectionStatus.CONNECTED)
				.connectedAt(Instant.now())
				.build());
		doThrow(new SduApiException(SduApiException.Reason.UPSTREAM, 502, "upstream_unavailable", "down"))
				.when(sduApiClient).revoke("live-token");

		service.disconnect(studentId);

		verify(sduApiClient).revoke("live-token");
		assertThat(connections.get(studentId).getAccessTokenEnc()).isNull();
		assertThat(connections.get(studentId).getStatus()).isEqualTo(SduConnectionStatus.REVOKED);
	}

}
