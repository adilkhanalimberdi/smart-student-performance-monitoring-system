package com.pm.course.backend.service.impl;

import com.pm.course.backend.config.SduProperties;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.integration.sdu.PkceUtil;
import com.pm.course.backend.integration.sdu.SduApiClient;
import com.pm.course.backend.integration.sdu.SduApiException;
import com.pm.course.backend.integration.sdu.SduValues;
import com.pm.course.backend.integration.sdu.TokenCipher;
import com.pm.course.backend.integration.sdu.dto.SduProfile;
import com.pm.course.backend.integration.sdu.dto.SduTokenResponse;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.RefreshTokenService;
import com.pm.course.backend.service.SduAuthService;
import com.pm.course.backend.service.SduSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class SduAuthServiceImpl implements SduAuthService {

	private final SduProperties sduProperties;
	private final SduApiClient sduApiClient;
	private final TokenCipher tokenCipher;
	private final TransactionTemplate transactionTemplate;
	private final SduAuthAttemptRepository sduAuthAttemptRepository;
	private final SduLoginCodeRepository sduLoginCodeRepository;
	private final SduConnectionRepository sduConnectionRepository;
	private final UserRepository userRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final JwtService jwtService;
	private final RefreshTokenService refreshTokenService;
	private final SduSyncService sduSyncService;
	private final SduSyncDatasetRepository sduSyncDatasetRepository;

	@Override
	public AuthorizationStart startAuthorization() {
		String state = PkceUtil.randomToken();
		String codeVerifier = PkceUtil.randomToken();
		String browserBinding = PkceUtil.randomToken();
		Instant now = Instant.now();

		sduAuthAttemptRepository.save(SduAuthAttempt.builder()
				.stateHash(PkceUtil.sha256Hex(state))
				.browserBindingHash(PkceUtil.sha256Hex(browserBinding))
				.codeVerifier(codeVerifier)
				.createdAt(now)
				.expiresAt(now.plus(sduProperties.attemptTtl()))
				.build());

		String authorizeUrl = sduApiClient.buildAuthorizeUrl(state, PkceUtil.codeChallenge(codeVerifier));
		return new AuthorizationStart(authorizeUrl, browserBinding);
	}

	@Override
	public String handleCallback(String state, String code, String error, String browserBinding) {
		try {
			// The attempt is validated and consumed before the code or the error is looked at
			SduAuthAttempt attempt = consumeAttempt(state, browserBinding);

			if (error != null && !error.isBlank()) {
				log.info("SDU authorization ended with error '{}'", error);
				throw new CallbackFailure("access_denied".equals(error) ? "access_denied" : "sdu_error");
			}
			if (code == null || code.isBlank()) {
				throw new CallbackFailure("invalid_request");
			}

			SduTokenResponse token = exchange(code, attempt.getCodeVerifier());
			SduProfile profile = fetchProfile(token.accessToken());

			SignIn signIn = transactionTemplate.execute(tx -> signIn(profile, token));
			sduSyncService.syncAsync(signIn.userId(), signIn.syncMode());

			return frontendRedirect("code", signIn.loginCode());
		} catch (CallbackFailure failure) {
			return frontendRedirect("error", failure.getMessage());
		} catch (RuntimeException e) {
			log.error("SDU callback failed", e);
			return frontendRedirect("error", "server_error");
		}
	}

	@Override
	public AuthResponse exchangeLoginCode(String loginCode) {
		if (loginCode == null || loginCode.isBlank()) {
			throw new BadCredentialsException("Login code is missing");
		}
		return transactionTemplate.execute(tx -> {
			SduLoginCode stored = sduLoginCodeRepository.findForUpdate(PkceUtil.sha256Hex(loginCode))
					.orElseThrow(() -> new BadCredentialsException("Login code is invalid"));
			if (stored.getConsumedAt() != null || stored.getExpiresAt().isBefore(Instant.now())) {
				throw new BadCredentialsException("Login code has expired");
			}
			stored.setConsumedAt(Instant.now());
			sduLoginCodeRepository.save(stored);

			User user = userRepository.findById(stored.getUserId())
					.orElseThrow(() -> new BadCredentialsException("Login code is invalid"));
			if (!user.isActive()) {
				throw new DisabledException("Account is deactivated");
			}
			return new AuthResponse(jwtService.generateToken(user), refreshTokenService.generate(user).getToken());
		});
	}

	@Override
	public void disconnect(UUID studentId) {
		SduConnection connection = sduConnectionRepository.findById(studentId).orElse(null);
		if (connection == null) {
			return;
		}
		if (connection.getAccessTokenEnc() != null) {
			try {
				sduApiClient.revoke(tokenCipher.decrypt(connection.getAccessTokenEnc()));
			} catch (RuntimeException e) {
				// The local token is deleted anyway; SDU rejects it once it expires
				log.warn("Could not revoke SDU token for student {}: {}", studentId, e.getMessage());
			}
		}
		connection.setAccessTokenEnc(null);
		connection.setExpiresAt(null);
		connection.setStatus(SduConnectionStatus.REVOKED);
		sduConnectionRepository.save(connection);
		log.info("Student {} disconnected SDU", studentId);
	}

	@Override
	@Async
	public void revokeInBackground(String accessTokenEnc) {
		try {
			sduApiClient.revoke(tokenCipher.decrypt(accessTokenEnc));
		} catch (RuntimeException e) {
			log.warn("Could not revoke the SDU token of a deleted account: {}", e.getMessage());
		}
	}

	private SduAuthAttempt consumeAttempt(String state, String browserBinding) {
		if (state == null || state.isBlank()) {
			throw new CallbackFailure("invalid_state");
		}
		SduAuthAttempt attempt = transactionTemplate.execute(tx -> {
			SduAuthAttempt found = sduAuthAttemptRepository.findForUpdate(PkceUtil.sha256Hex(state)).orElse(null);
			if (found == null || found.getConsumedAt() != null) {
				return null;
			}
			if (browserBinding == null || !constantTimeEquals(found.getBrowserBindingHash(), PkceUtil.sha256Hex(browserBinding))) {
				return null;
			}
			found.setConsumedAt(Instant.now());
			return sduAuthAttemptRepository.save(found);
		});
		if (attempt == null) {
			throw new CallbackFailure("invalid_state");
		}
		if (attempt.getExpiresAt().isBefore(Instant.now())) {
			throw new CallbackFailure("expired");
		}
		return attempt;
	}

	private SduTokenResponse exchange(String code, String codeVerifier) {
		try {
			return sduApiClient.exchangeCode(code, codeVerifier);
		} catch (SduApiException e) {
			log.warn("SDU code exchange failed: {} ({})", e.getMessage(), e.getCode());
			throw new CallbackFailure("exchange_failed");
		}
	}

	private SduProfile fetchProfile(String accessToken) {
		try {
			SduProfile profile = sduApiClient.getProfile(accessToken);
			if (profile == null || SduValues.text(profile.studentId()) == null) {
				throw new CallbackFailure("profile_failed");
			}
			return profile;
		} catch (SduApiException e) {
			log.warn("SDU profile request failed: {} ({})", e.getMessage(), e.getCode());
			throw new CallbackFailure(e.getReason() == SduApiException.Reason.RECONNECT_REQUIRED ? "sdu_reconnect_required" : "profile_failed");
		}
	}

	private record SignIn(UUID userId, String loginCode, SyncMode syncMode) {}

	private SignIn signIn(SduProfile sduProfile, SduTokenResponse token) {
		String studentId = SduValues.text(sduProfile.studentId(), 32);
		String fullName = SduValues.text(sduProfile.fullname(), 255);
		String email = SduValues.text(sduProfile.email(), 255);

		User user = userRepository.findBySduStudentId(studentId).orElse(null);
		if (user == null) {
			user = createStudent(studentId, fullName, email);
		} else {
			if (user.getRole() != UserRole.STUDENT) {
				throw new CallbackFailure("account_conflict");
			}
			if (fullName != null) {
				user.setFullName(fullName);
			}
			if (email != null && !email.equalsIgnoreCase(user.getEmail()) && !userRepository.existsByEmail(email.toLowerCase())) {
				user.setEmail(email.toLowerCase());
			}
			user = userRepository.save(user);
		}
		if (!user.isActive()) {
			throw new CallbackFailure("account_disabled");
		}

		Instant now = Instant.now();
		SduConnection connection = sduConnectionRepository.findById(user.getId()).orElse(null);
		if (connection == null) {
			connection = SduConnection.builder()
					.user(user)
					.connectedAt(now)
					.build();
		}
		connection.setAccessTokenEnc(tokenCipher.encrypt(token.accessToken()));
		connection.setScope(token.scope() != null ? token.scope() : sduProperties.scopes());
		connection.setExpiresAt(token.expiresIn() != null ? now.plusSeconds(token.expiresIn()) : null);
		connection.setStatus(SduConnectionStatus.CONNECTED);
		connection.setConnectedAt(now);
		sduConnectionRepository.save(connection);

		boolean anyDatasetFailed = sduSyncDatasetRepository.findByIdStudentId(user.getId()).stream()
				.anyMatch(d -> d.getErrorCode() != null);
		SyncMode mode = SyncMode.next(connection.getLastSuccessAt(), anyDatasetFailed, now);

		String loginCode = PkceUtil.randomToken();
		sduLoginCodeRepository.save(SduLoginCode.builder()
				.codeHash(PkceUtil.sha256Hex(loginCode))
				.userId(user.getId())
				.expiresAt(now.plus(sduProperties.loginCodeTtl()))
				.build());

		log.info("Student {} signed in with SDU", user.getUsername());
		return new SignIn(user.getId(), loginCode, mode);
	}

	private User createStudent(String studentId, String fullName, String email) {
		String username = userRepository.existsByUsername(studentId) ? "sdu_" + studentId : studentId;
		String normalizedEmail = email != null && !userRepository.existsByEmail(email.toLowerCase()) ? email.toLowerCase() : null;

		User user = userRepository.save(User.builder()
				.username(username)
				.sduStudentId(studentId)
				.fullName(fullName != null ? fullName : studentId)
				.email(normalizedEmail)
				.role(UserRole.STUDENT)
				.isActive(true)
				.build());

		studentProfileRepository.save(StudentProfile.builder()
				.user(user)
				.cumulativeGpa(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
				.currentRiskScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
				.riskLevel(RiskLevel.LOW)
				.build());

		log.info("Created student account {} from SDU", username);
		return user;
	}

	private String frontendRedirect(String param, String value) {
		return UriComponentsBuilder.fromUriString(sduProperties.frontendCompleteUrl())
				.queryParam(param, value)
				.encode()
				.toUriString();
	}

	private static boolean constantTimeEquals(String a, String b) {
		return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
	}

	/**
	 * Ends the callback with an error code the SPA can show.
	 */
	private static final class CallbackFailure extends RuntimeException {
		private CallbackFailure(String code) {
			super(code, null, false, false);
		}
	}

}
