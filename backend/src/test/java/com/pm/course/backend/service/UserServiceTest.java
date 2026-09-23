package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.UserResponse;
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
import org.springframework.security.crypto.password.PasswordEncoder;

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
	void create_emailAlreadyInUse_throwsIllegalArgumentException() {
		RegisterRequest request = new RegisterRequest("newuser", "student@test.com", "pass123", "New User");
		when(userRepository.existsByEmail("student@test.com")).thenReturn(true);

		assertThatThrownBy(() -> userService.create(request))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessage("Email is already in use.");

		verify(userRepository, never()).save(any());
	}

	@Test
	void create_usernameAlreadyTaken_throwsIllegalArgumentException() {
		RegisterRequest request = new RegisterRequest("teststudent", "new@test.com", "pass123", "Test Student");
		when(userRepository.existsByEmail("new@test.com")).thenReturn(false);
		when(userRepository.existsByUsername("teststudent")).thenReturn(true);

		assertThatThrownBy(() -> userService.create(request))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessage("Username is already taken.");

		verify(userRepository, never()).save(any());
	}

	@Test
	void create_success_savesAndReturnsUser() {
		RegisterRequest request = new RegisterRequest("newuser", "new@test.com", "plainPass", "New User");

		when(userRepository.existsByEmail("new@test.com")).thenReturn(false);
		when(userRepository.existsByUsername("newuser")).thenReturn(false);
		when(passwordEncoder.encode("plainPass")).thenReturn("encodedPass");
		when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

		User createdUser = userService.create(request);

		assertThat(createdUser.getUsername()).isEqualTo("newuser");
		assertThat(createdUser.getEmail()).isEqualTo("new@test.com");
		assertThat(createdUser.getFullName()).isEqualTo("New User");
		assertThat(createdUser.getPassword()).isEqualTo("encodedPass");
		assertThat(createdUser.getRole()).isEqualTo(UserRole.STUDENT);
		assertThat(createdUser.isActive()).isTrue();
		verify(userRepository).save(any(User.class));
	}

}
