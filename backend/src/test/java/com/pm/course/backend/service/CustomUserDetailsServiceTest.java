package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.service.impl.CustomUserDetailsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomUserDetailsServiceTest {

	@Mock
	private UserRepository userRepository;

	@InjectMocks
	private CustomUserDetailsService customUserDetailsService;

	private User user;

	@BeforeEach
	void setUp() {
		user = User.builder()
				.id(UUID.randomUUID())
				.username("teacher_bob")
				.password("securePassword")
				.email("bob@example.com")
				.fullName("Bob Teacher")
				.role(UserRole.TEACHER)
				.isActive(true)
				.build();
	}

	@Test
	void loadUserByUsername_userFound_returnsUserDetails() {
		when(userRepository.findByUsername("teacher_bob")).thenReturn(Optional.of(user));

		UserDetails userDetails = customUserDetailsService.loadUserByUsername("teacher_bob");

		assertThat(userDetails).isInstanceOf(CustomUserDetails.class);
		assertThat(userDetails.getUsername()).isEqualTo("teacher_bob");
		assertThat(userDetails.getPassword()).isEqualTo("securePassword");
		assertThat(userDetails.isEnabled()).isTrue();
		assertThat(userDetails.getAuthorities()).anyMatch(a -> a.getAuthority().equals("ROLE_TEACHER"));
	}

	@Test
	void loadUserByUsername_userNotFound_throwsUsernameNotFoundException() {
		when(userRepository.findByUsername("ghost")).thenReturn(Optional.empty());

		assertThatThrownBy(() -> customUserDetailsService.loadUserByUsername("ghost"))
				.isInstanceOf(UsernameNotFoundException.class)
				.hasMessageContaining("User with username ghost not found.");
	}

}
