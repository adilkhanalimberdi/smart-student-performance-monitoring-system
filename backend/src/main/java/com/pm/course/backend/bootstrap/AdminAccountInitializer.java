package com.pm.course.backend.bootstrap;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NullMarked;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates the first administrator from configuration when the database has none, so a fresh
 * deployment can be set up without inserting rows by hand. Students never need this: they are
 * created on their first sign-in with SDU.
 */
@Slf4j
@Component
public class AdminAccountInitializer implements ApplicationRunner {

	private static final int MIN_PASSWORD_LENGTH = 8;

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final String username;
	private final String password;
	private final String email;
	private final String fullName;

	public AdminAccountInitializer(
			UserRepository userRepository,
			PasswordEncoder passwordEncoder,
			@Value("${app.bootstrap-admin.username:}") String username,
			@Value("${app.bootstrap-admin.password:}") String password,
			@Value("${app.bootstrap-admin.email:}") String email,
			@Value("${app.bootstrap-admin.full-name:System Administrator}") String fullName
	) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.username = username;
		this.password = password;
		this.email = email;
		this.fullName = fullName;
	}

	@Override
	@NullMarked
	@Transactional
	public void run(ApplicationArguments args) {
		if (userRepository.countByRole(UserRole.ADMIN) > 0) {
			return;
		}
		if (username == null || username.isBlank() || password == null || password.isBlank()) {
			log.warn("No administrator exists. Set APP_ADMIN_USERNAME and APP_ADMIN_PASSWORD to create the first one.");
			return;
		}
		if (password.length() < MIN_PASSWORD_LENGTH) {
			log.warn("APP_ADMIN_PASSWORD must be at least {} characters; the first administrator was not created.", MIN_PASSWORD_LENGTH);
			return;
		}
		if (userRepository.existsByUsername(username.trim())) {
			log.warn("Cannot create the first administrator: username '{}' is already taken.", username.trim());
			return;
		}

		userRepository.save(User.builder()
				.username(username.trim())
				.password(passwordEncoder.encode(password))
				.email(email == null || email.isBlank() ? null : email.trim().toLowerCase())
				.fullName(fullName == null || fullName.isBlank() ? "System Administrator" : fullName.trim())
				.role(UserRole.ADMIN)
				.isActive(true)
				.build());
		log.info("Created the first administrator '{}'", username.trim());
	}

}
