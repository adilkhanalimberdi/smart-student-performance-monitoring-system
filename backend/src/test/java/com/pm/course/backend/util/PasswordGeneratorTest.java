package com.pm.course.backend.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordGeneratorTest {

	@Test
	void containsEveryCharacterClass_andIsRandom() {
		String password = PasswordGenerator.generate();

		assertThat(password).hasSize(PasswordGenerator.DEFAULT_LENGTH)
				.containsPattern("[A-Z]")
				.containsPattern("[a-z]")
				.containsPattern("[2-9]")
				.containsPattern("[-!@#$%^&*_=+?]")
				.doesNotContainPattern("[0O1lI]");
		assertThat(PasswordGenerator.generate()).isNotEqualTo(password);
	}

}
