package com.pm.course.backend.util;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

import java.util.Arrays;
import java.util.Objects;

/**
 * Pages of every list (D14): 20 rows by default, at most 100, and the entity id as the last sort key so rows never
 * move between pages when other keys tie.
 */
public final class PageRequests {

	public static final int DEFAULT_SIZE = 20;
	public static final int MAX_SIZE = 100;

	private PageRequests() {
	}

	/** For queries that order themselves. */
	public static Pageable unsorted(int page, int size) {
		int safeSize = size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE);
		return PageRequest.of(Math.max(0, page), safeSize);
	}

	public static Pageable of(int page, int size, Sort sort, String idProperty) {
		int safeSize = size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE);
		return PageRequest.of(Math.max(0, page), safeSize, sort.and(Sort.by(idProperty)));
	}

	/** All given filters together; a null filter (an unused search field) is left out. */
	@SafeVarargs
	public static <T> Specification<T> allOf(Specification<T>... filters) {
		return Arrays.stream(filters).filter(Objects::nonNull).reduce(Specification::and)
				.orElse((root, query, cb) -> cb.conjunction());
	}

	/** A search text as a case-insensitive LIKE pattern, with % and _ taken literally; null for a blank search. */
	public static String likePattern(String search) {
		if (search == null || search.isBlank()) {
			return null;
		}
		String escaped = search.trim().toLowerCase(java.util.Locale.ROOT)
				.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
		return "%" + escaped + "%";
	}

}
