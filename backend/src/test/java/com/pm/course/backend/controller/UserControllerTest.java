package com.pm.course.backend.controller;

import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.mapper.UserMapper;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {

	@Mock
	private UserService userService;

	@Mock
	private UserMapper userMapper;

	@Mock
	private Authentication authentication;

	@InjectMocks
	private UserController userController;

	private UUID userId;

	@BeforeEach
	void setUp() {
		userId = UUID.randomUUID();
	}

	@Test
	void getById_returnsUserResponse() {
		UserResponse userResponse = new UserResponse(userId, "student_john", "john@example.com", "John Student", UserRole.STUDENT, true);

		when(userService.getById(userId)).thenReturn(userResponse);

		ResponseEntity<ApiResponse<UserResponse>> response = userController.getById(userId);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().data()).isEqualTo(userResponse);
		verify(userService).getById(userId);
	}

	@Test
	void getCurrentUser_returnsUserResponse() {
		User user = User.builder()
				.id(userId)
				.username("student_john")
				.email("john@example.com")
				.fullName("John Student")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build();
		UserResponse userResponse = new UserResponse(userId, "student_john", "john@example.com", "John Student", UserRole.STUDENT, true);

		when(authentication.getName()).thenReturn("student_john");
		when(userService.getByUsername("student_john")).thenReturn(user);
		when(userMapper.toResponse(user)).thenReturn(userResponse);

		ResponseEntity<ApiResponse<UserResponse>> response = userController.getCurrentUser(authentication);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().data()).isEqualTo(userResponse);
	}

}
