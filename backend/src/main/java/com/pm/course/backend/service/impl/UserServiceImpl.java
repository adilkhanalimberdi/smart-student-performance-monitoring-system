package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.mapper.UserMapper;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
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
	public User create(RegisterRequest request) {
		if (userRepository.existsByEmail(request.email())) {
			throw new IllegalArgumentException("Email is already in use.");
		}

		if (userRepository.existsByUsername(request.username())) {
			throw new IllegalArgumentException("Username is already taken.");
		}

		String fullName = (request.fullName() != null && !request.fullName().isBlank())
				? request.fullName()
				: request.username();

		User user = User.builder()
				.username(request.username())
				.email(request.email())
				.fullName(fullName)
				.password(passwordEncoder.encode(request.password()))
				.role(UserRole.STUDENT)
				.isActive(true)
				.build();

		return userRepository.save(user);
	}

}
