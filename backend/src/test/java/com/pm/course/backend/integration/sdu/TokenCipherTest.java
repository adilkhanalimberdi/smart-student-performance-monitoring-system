package com.pm.course.backend.integration.sdu;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TokenCipherTest {

	private static final String KEY = Base64.getEncoder().encodeToString(new byte[32]);

	@Test
	void encryptThenDecrypt_roundTrips_withFreshIv() {
		TokenCipher cipher = new TokenCipher(SduTestFixtures.properties(KEY));

		String first = cipher.encrypt("secret-access-token");
		String second = cipher.encrypt("secret-access-token");

		assertThat(first).isNotEqualTo(second).doesNotContain("secret-access-token");
		assertThat(cipher.decrypt(first)).isEqualTo("secret-access-token");
		assertThat(cipher.decrypt(second)).isEqualTo("secret-access-token");
	}

	@Test
	void decrypt_withOtherKey_fails() {
		String otherKey = Base64.getEncoder().encodeToString("0123456789abcdef0123456789abcdef".getBytes());
		String encrypted = new TokenCipher(SduTestFixtures.properties(KEY)).encrypt("token");

		assertThatThrownBy(() -> new TokenCipher(SduTestFixtures.properties(otherKey)).decrypt(encrypted))
				.isInstanceOf(IllegalStateException.class);
	}

	@Test
	void missingOrShortKey_isRejectedAtStartup() {
		assertThatThrownBy(() -> new TokenCipher(SduTestFixtures.properties(null)))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> new TokenCipher(SduTestFixtures.properties(Base64.getEncoder().encodeToString(new byte[16]))))
				.isInstanceOf(IllegalStateException.class);
	}

}
