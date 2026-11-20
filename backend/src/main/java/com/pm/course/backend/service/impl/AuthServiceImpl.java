package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.service.AuthService;
import com.pm.course.backend.service.RefreshTokenService;
import com.pm.course.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

	private final AuthenticationManager authenticationManager;
	private final JwtService jwtService;
	private final UserService userService;
	private final RefreshTokenService refreshTokenService;
	private final LoginAttemptService loginAttemptService;

	@Override
	@Transactional(rollbackFor = Exception.class)
	public AuthResponse login(LoginRequest request) {
		UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
				request.username(),
				request.password()
		);
		loginAttemptService.beginAttempt(request.username());
		try {
			authenticationManager.authenticate(authToken);
		} catch (BadCredentialsException ex) {
			// Also thrown for unknown usernames, so they are counted the same way
			loginAttemptService.recordFailure(request.username());
			throw ex;
		} catch (RuntimeException ex) {
			// Disabled account or the user lookup failed: no password was checked, so it is not a guess
			loginAttemptService.cancelAttempt(request.username());
			throw ex;
		}
		loginAttemptService.recordSuccess(request.username());

		var user = userService.getByUsername(request.username());
		String accessToken = jwtService.generateToken(user);
		String refreshToken = refreshTokenService.generate(user).getToken();

		return new AuthResponse(accessToken, refreshToken);
	}

	@Override
	public AuthResponse refresh(RefreshRequest request) {
		var token = refreshTokenService.validateAndRotate(request.refreshToken());

		var user = token.getUser();
		String accessToken = jwtService.generateToken(user);
		String refreshToken = token.getToken();

		return new AuthResponse(accessToken, refreshToken);
	}

}
