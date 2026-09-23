package com.pm.course.backend.bootstrap;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NullMarked;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Component
@Profile("!prod")
@RequiredArgsConstructor
public class DatabaseDataSeeder implements CommandLineRunner {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;

	@Override
	@NullMarked
	@Transactional(rollbackFor = Exception.class)
	public void run(String... args) {
		if (userRepository.count() > 0) {
			log.info("Database already seeded. Skipping data seeding.");
			return;
		}

		log.info("Seeding database with default users for each role...");

		List<User> users = List.of(
				User.builder()
						.username("admin")
						.password(passwordEncoder.encode("admin123"))
						.email("admin@spms.local")
						.fullName("System Administrator")
						.role(UserRole.ADMIN)
						.isActive(true)
						.build(),
				User.builder()
						.username("alimberdi")
						.password(passwordEncoder.encode("adilkhan21"))
						.email("adilkhankerimshe@gmail.com")
						.fullName("Adilkhan Kerimshe")
						.role(UserRole.STUDENT)
						.isActive(true)
						.build(),
				User.builder()
						.username("weeebdev")
						.password(passwordEncoder.encode("adil123"))
						.email("adil.akhmetov@sdu.edu.kz")
						.fullName("Adil Akhmetov")
						.role(UserRole.TEACHER)
						.isActive(true)
						.build(),
				User.builder()
						.username("advisor")
						.password(passwordEncoder.encode("advisor123"))
						.email("advisor@sdu.edu.kz")
						.fullName("Academic Advisor")
						.role(UserRole.ADVISOR)
						.isActive(true)
						.build()
		);

		userRepository.saveAll(users);
		log.info("Default users seeded successfully (ADMIN, STUDENT, TEACHER, ADVISOR).");
	}

}
