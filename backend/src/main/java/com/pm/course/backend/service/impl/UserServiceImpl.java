package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.ChangePasswordRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.mapper.UserMapper;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.service.RefreshTokenService;
import com.pm.course.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

	private final UserMapper userMapper;
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;
	private final RefreshTokenService refreshTokenService;

	@Override
	@Transactional(readOnly = true)
	public User getByUsername(String username) {
		return userRepository.findByUsername(username)
				.orElseThrow(() -> new ResourceNotFoundException("User with username " + username + " not found."));
	}

	@Override
	@Transactional(readOnly = true)
	public UserResponse getById(UUID id) {
		return userRepository.findById(id)
				.map(userMapper::toResponse)
				.orElseThrow(() -> new ResourceNotFoundException("User with id " + id + " not found."));
	}

	@Override
	@Transactional(rollbackFor = Exception.class)
	public AuthResponse changePassword(String username, ChangePasswordRequest request) {
		User user = getByUsername(username);
		if (user.getPassword() == null) {
			throw new IllegalArgumentException("This account signs in with SDU and has no password.");
		}
		if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
			throw new IllegalArgumentException("Current password is incorrect.");
		}

		String newPassword = request.newPassword();
		if (newPassword.equals(request.currentPassword())) {
			throw new IllegalArgumentException("New password must differ from the current one.");
		}
		if (newPassword.toLowerCase().contains(user.getUsername().toLowerCase())) {
			throw new IllegalArgumentException("New password must not contain the username.");
		}
		if (newPassword.chars().noneMatch(Character::isLetter) || newPassword.chars().noneMatch(Character::isDigit)) {
			throw new IllegalArgumentException("New password must contain letters and digits.");
		}

		user.setPassword(passwordEncoder.encode(newPassword));
		userRepository.save(user);

		// generate() replaces every earlier refresh token, so other sessions end when their access token expires
		return new AuthResponse(jwtService.generateToken(user), refreshTokenService.generate(user).getToken());
	}

}
