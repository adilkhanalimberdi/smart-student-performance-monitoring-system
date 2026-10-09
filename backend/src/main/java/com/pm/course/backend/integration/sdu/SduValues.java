package com.pm.course.backend.integration.sdu;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Lenient conversion of raw SDU JSON values. SDU fields are nullable and may arrive as numbers or strings;
 * anything that does not parse becomes null ("unavailable"), never zero.
 */
public final class SduValues {

	private static final ZoneId SDU_ZONE = ZoneId.of("Asia/Almaty");

	private SduValues() {
		// Utility class
	}

	public static String text(Object value) {
		return text(value, Integer.MAX_VALUE);
	}

	public static String text(Object value, int maxLength) {
		if (value == null) {
			return null;
		}
		String result;
		if (value instanceof Collection<?> collection) {
			result = collection.stream()
					.map(SduValues::text)
					.filter(s -> s != null && !s.isBlank())
					.collect(Collectors.joining(", "));
		} else if (value instanceof Map<?, ?> map) {
			Object name = map.containsKey("name") ? map.get("name") : map.get("fullname");
			result = name != null ? text(name) : map.toString();
		} else {
			result = value.toString().trim();
		}
		if (result.isEmpty()) {
			return null;
		}
		return result.length() > maxLength ? result.substring(0, maxLength) : result;
	}

	public static BigDecimal decimal(Object value) {
		if (value == null || value instanceof Boolean) {
			return null;
		}
		if (value instanceof Number number) {
			return new BigDecimal(number.toString()).setScale(2, RoundingMode.HALF_UP);
		}
		String s = value.toString().trim().replace(',', '.').replace("%", "");
		if (s.isEmpty()) {
			return null;
		}
		try {
			return new BigDecimal(s).setScale(2, RoundingMode.HALF_UP);
		} catch (NumberFormatException e) {
			return null;
		}
	}

	public static Integer integer(Object value) {
		BigDecimal d = decimal(value);
		return d != null ? d.setScale(0, RoundingMode.HALF_UP).intValue() : null;
	}

	public static Long longValue(Object value) {
		BigDecimal d = decimal(value);
		return d != null ? d.setScale(0, RoundingMode.HALF_UP).longValue() : null;
	}

	/**
	 * ISO 8601 timestamp. Offsets are honored; a timestamp without offset is read as SDU local time.
	 */
	public static Instant instant(Object value) {
		String s = text(value);
		if (s == null) {
			return null;
		}
		try {
			return OffsetDateTime.parse(s).toInstant();
		} catch (DateTimeParseException ignored) {
			// fall through
		}
		try {
			return Instant.parse(s);
		} catch (DateTimeParseException ignored) {
			// fall through
		}
		try {
			return LocalDateTime.parse(s).atZone(SDU_ZONE).toInstant();
		} catch (DateTimeParseException ignored) {
			return null;
		}
	}

	public static Instant instantOrNow(Object value) {
		Instant instant = instant(value);
		return instant != null ? instant : Instant.now();
	}

}
