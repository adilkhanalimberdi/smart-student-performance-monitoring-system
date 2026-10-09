package com.pm.course.backend.integration.sdu;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Random values and hashes for the OAuth 2.0 Authorization Code + PKCE (S256) flow.
 */
public final class PkceUtil {

	private static final SecureRandom RANDOM = new SecureRandom();
	private static final Base64.Encoder BASE64_URL = Base64.getUrlEncoder().withoutPadding();

	private PkceUtil() {
		// Utility class
	}

	/**
	 * 32 random bytes as unpadded base64url: 43 URL-safe characters, valid as state or code_verifier.
	 */
	public static String randomToken() {
		byte[] bytes = new byte[32];
		RANDOM.nextBytes(bytes);
		return BASE64_URL.encodeToString(bytes);
	}

	/**
	 * BASE64URL(SHA256(verifier)) without padding, as required by code_challenge_method=S256.
	 */
	public static String codeChallenge(String codeVerifier) {
		return BASE64_URL.encodeToString(sha256(codeVerifier.getBytes(StandardCharsets.US_ASCII)));
	}

	/**
	 * Hex SHA-256, used to store states and one-time codes without keeping the raw value.
	 */
	public static String sha256Hex(String value) {
		return HexFormat.of().formatHex(sha256(value.getBytes(StandardCharsets.UTF_8)));
	}

	private static byte[] sha256(byte[] input) {
		try {
			return MessageDigest.getInstance("SHA-256").digest(input);
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException("SHA-256 is not available", e);
		}
	}

}
