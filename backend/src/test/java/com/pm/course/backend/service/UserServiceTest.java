package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.dto.request.ChangePasswordRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.service.impl.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.mapper.UserMapper;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.service.impl.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

	@Mock
	private UserMapper userMapper;

	@Mock
	private UserRepository userRepository;

	@Mock
	private PasswordEncoder passwordEncoder;

	@Mock
	private JwtService jwtService;

	@Mock
	private RefreshTokenService refreshTokenService;

	@InjectMocks
	private UserServiceImpl userService;

	private User user;
	private UUID userId;

	@BeforeEach
	void setUp() {
		userId = UUID.randomUUID();
		user = User.builder()
				.id(userId)
				.username("teststudent")
				.email("student@test.com")
				.fullName("Test Student")
				.password("encoded_secret")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build();
	}

	@Test
	void getByUsername_found_returnsUser() {
		when(userRepository.findByUsername("teststudent")).thenReturn(Optional.of(user));

		User result = userService.getByUsername("teststudent");

		assertThat(result).isEqualTo(user);
	}

	@Test
	void getByUsername_notFound_throwsResourceNotFoundException() {
		when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());

		assertThatThrownBy(() -> userService.getByUsername("unknown"))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessageContaining("User with username unknown not found.");
	}

	@Test
	void getById_found_returnsUserResponse() {
		UserResponse expectedResponse = new UserResponse(userId, "teststudent", "student@test.com", "Test Student", UserRole.STUDENT, true);

		when(userRepository.findById(userId)).thenReturn(Optional.of(user));
		when(userMapper.toResponse(user)).thenReturn(expectedResponse);

		UserResponse actualResponse = userService.getById(userId);

		assertThat(actualResponse).isEqualTo(expectedResponse);
	}

	@Test
	void getById_notFound_throwsResourceNotFoundException() {
		when(userRepository.findById(userId)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> userService.getById(userId))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessageContaining("User with id " + userId + " not found.");
	}

	@Test
	void changePassword_valid_savesEncodedPasswordAndIssuesNewTokens() {
		when(userRepository.findByUsername("teststudent")).thenReturn(Optional.of(user));
		when(passwordEncoder.matches("old-password-1", "encoded_secret")).thenReturn(true);
		when(passwordEncoder.encode("Brand-new-pass-42")).thenReturn("encoded_new");
		when(jwtService.generateToken(user)).thenReturn("access");
		when(refreshTokenService.generate(user)).thenReturn(RefreshToken.builder().token("refresh").build());

		AuthResponse response = userService.changePassword("teststudent",
				new ChangePasswordRequest("old-password-1", "Brand-new-pass-42"));

		assertThat(user.getPassword()).isEqualTo("encoded_new");
		assertThat(response).isEqualTo(new AuthResponse("access", "refresh"));
		verify(userRepository).save(user);
	}

	@Test
	void changePassword_wrongCurrentPassword_isRejected() {
		when(userRepository.findByUsername("teststudent")).thenReturn(Optional.of(user));
		when(passwordEncoder.matches("wrong", "encoded_secret")).thenReturn(false);

		assertThatThrownBy(() -> userService.changePassword("teststudent",
				new ChangePasswordRequest("wrong", "Brand-new-pass-42")))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("incorrect");
		verify(userRepository, never()).save(any());
	}

	@Test
	void changePassword_weakOrSduOnlyAccount_isRejected() {
		when(userRepository.findByUsername("teststudent")).thenReturn(Optional.of(user));
		when(passwordEncoder.matches(any(), any())).thenReturn(true);

		assertThatThrownBy(() -> userService.changePassword("teststudent",
				new ChangePasswordRequest("old-password-1", "teststudent2026")))
				.hasMessageContaining("username");
		assertThatThrownBy(() -> userService.changePassword("teststudent",
				new ChangePasswordRequest("old-password-1", "onlyletterspassword")))
				.hasMessageContaining("letters and digits");

		user.setPassword(null);
		assertThatThrownBy(() -> userService.changePassword("teststudent",
				new ChangePasswordRequest("x", "Brand-new-pass-42")))
				.hasMessageContaining("SDU");
		verify(userRepository, never()).save(any());
	}

}
