package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.service.AuthService;
import com.pm.course.backend.service.RefreshTokenService;
import com.pm.course.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

	private final AuthenticationManager authenticationManager;
	private final JwtService jwtService;
	private final UserService userService;
	private final RefreshTokenService refreshTokenService;

	@Override
	@Transactional(rollbackFor = Exception.class)
	public AuthResponse login(LoginRequest request) {
		UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
				request.username(),
				request.password()
		);
		authenticationManager.authenticate(authToken);

		var user = userService.getByUsername(request.username());
		String accessToken = jwtService.generateToken(user);
		String refreshToken = refreshTokenService.generate(user).getToken();

		return new AuthResponse(accessToken, refreshToken);
	}

	@Override
	@Transactional(rollbackFor = Exception.class)
	public AuthResponse register(RegisterRequest request) {
		var user = userService.create(request);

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
