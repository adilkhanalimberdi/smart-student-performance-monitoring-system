package com.pm.course.backend.util;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Random passwords for accounts the system creates or resets. Always contains upper and lower case
 * letters, digits and symbols; look-alike characters (0/O, 1/l/I) are left out so it can be read aloud.
 */
public final class PasswordGenerator {

	private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
	private static final String LOWER = "abcdefghijkmnpqrstuvwxyz";
	private static final String DIGITS = "23456789";
	private static final String SYMBOLS = "!@#$%^&*-_=+?";
	private static final String ALL = UPPER + LOWER + DIGITS + SYMBOLS;
	private static final SecureRandom RANDOM = new SecureRandom();

	public static final int DEFAULT_LENGTH = 16;

	private PasswordGenerator() {
		// Utility class
	}

	public static String generate() {
		return generate(DEFAULT_LENGTH);
	}

	public static String generate(int length) {
		if (length < 4) {
			throw new IllegalArgumentException("Password length must be at least 4");
		}
		List<Character> chars = new ArrayList<>(length);
		chars.add(pick(UPPER));
		chars.add(pick(LOWER));
		chars.add(pick(DIGITS));
		chars.add(pick(SYMBOLS));
		while (chars.size() < length) {
			chars.add(pick(ALL));
		}
		Collections.shuffle(chars, RANDOM);
		StringBuilder password = new StringBuilder(length);
		chars.forEach(password::append);
		return password.toString();
	}

	private static char pick(String alphabet) {
		return alphabet.charAt(RANDOM.nextInt(alphabet.length()));
	}

}
