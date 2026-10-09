package com.pm.course.backend.bootstrap;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminAccountInitializerTest {

	@Mock
	private UserRepository userRepository;
	@Mock
	private PasswordEncoder passwordEncoder;

	private AdminAccountInitializer initializer(String username, String password) {
		return new AdminAccountInitializer(userRepository, passwordEncoder, username, password, "Admin@SDU.edu.kz", "Main Admin");
	}

	@Test
	void createsFirstAdmin_whenNoneExists() {
		when(userRepository.countByRole(UserRole.ADMIN)).thenReturn(0L);
		when(passwordEncoder.encode("long-enough-pass")).thenReturn("hashed");

		initializer("root", "long-enough-pass").run(null);

		ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
		verify(userRepository).save(saved.capture());
		assertThat(saved.getValue().getRole()).isEqualTo(UserRole.ADMIN);
		assertThat(saved.getValue().getPassword()).isEqualTo("hashed");
		assertThat(saved.getValue().getEmail()).isEqualTo("admin@sdu.edu.kz");
		assertThat(saved.getValue().isActive()).isTrue();
	}

	@Test
	void doesNothing_whenAnAdminAlreadyExists() {
		when(userRepository.countByRole(UserRole.ADMIN)).thenReturn(1L);

		initializer("root", "long-enough-pass").run(null);

		verify(userRepository, never()).save(any());
	}

	@Test
	void skips_whenNotConfiguredOrPasswordTooShort() {
		when(userRepository.countByRole(UserRole.ADMIN)).thenReturn(0L);

		initializer("", "").run(null);
		initializer("root", "short").run(null);

		verify(userRepository, never()).save(any());
	}

}
