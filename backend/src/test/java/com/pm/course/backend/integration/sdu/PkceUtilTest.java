package com.pm.course.backend.integration.sdu;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PkceUtilTest {

	@Test
	void codeChallenge_matchesRfc7636Example() {
		// RFC 7636, Appendix B
		assertThat(PkceUtil.codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"))
				.isEqualTo("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
	}

	@Test
	void randomToken_isUrlSafeAndLongEnoughForVerifier() {
		String token = PkceUtil.randomToken();

		assertThat(token).hasSize(43).matches("[A-Za-z0-9_-]+");
		assertThat(PkceUtil.randomToken()).isNotEqualTo(token);
	}

	@Test
	void sha256Hex_isStableHex() {
		assertThat(PkceUtil.sha256Hex("abc"))
				.isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
	}

}
