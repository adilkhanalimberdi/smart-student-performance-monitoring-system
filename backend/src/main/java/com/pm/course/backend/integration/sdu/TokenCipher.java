package com.pm.course.backend.integration.sdu;

import com.pm.course.backend.config.SduProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * AES-256-GCM encryption of SDU access tokens at rest. The output is base64(iv || ciphertext).
 */
@Component
public class TokenCipher {

	private static final int IV_LENGTH = 12;
	private static final int TAG_BITS = 128;
	private static final SecureRandom RANDOM = new SecureRandom();

	private final SecretKeySpec key;

	public TokenCipher(SduProperties properties) {
		String encoded = properties.tokenEncryptionKey();
		if (encoded == null || encoded.isBlank()) {
			throw new IllegalStateException("app.sdu.token-encryption-key (SDU_TOKEN_ENC_KEY) must be set");
		}
		byte[] keyBytes;
		try {
			keyBytes = Base64.getDecoder().decode(encoded.trim());
		} catch (IllegalArgumentException e) {
			throw new IllegalStateException("app.sdu.token-encryption-key (SDU_TOKEN_ENC_KEY) is not valid base64; "
					+ "generate one with: openssl rand -base64 32", e);
		}
		if (keyBytes.length != 32) {
			throw new IllegalStateException("app.sdu.token-encryption-key must be 32 bytes encoded as base64");
		}
		this.key = new SecretKeySpec(keyBytes, "AES");
	}

	public String encrypt(String plainText) {
		try {
			byte[] iv = new byte[IV_LENGTH];
			RANDOM.nextBytes(iv);
			Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
			cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
			byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
			return Base64.getEncoder().encodeToString(ByteBuffer.allocate(iv.length + encrypted.length)
					.put(iv)
					.put(encrypted)
					.array());
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("Could not encrypt SDU token", e);
		}
	}

	public String decrypt(String cipherText) {
		try {
			byte[] data = Base64.getDecoder().decode(cipherText);
			Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
			cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, data, 0, IV_LENGTH));
			byte[] plain = cipher.doFinal(data, IV_LENGTH, data.length - IV_LENGTH);
			return new String(plain, StandardCharsets.UTF_8);
		} catch (GeneralSecurityException | IllegalArgumentException e) {
			throw new IllegalStateException("Could not decrypt SDU token", e);
		}
	}

}
