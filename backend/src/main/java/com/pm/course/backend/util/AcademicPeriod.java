package com.pm.course.backend.util;

import java.util.Collection;
import java.util.Comparator;
import java.util.Optional;

/**
 * An SDU academic period: the start year of the academic year and the term (1..3).
 */
public record AcademicPeriod(int year, int term) implements Comparable<AcademicPeriod> {

	private static final Comparator<AcademicPeriod> ORDER = Comparator
			.comparingInt(AcademicPeriod::year)
			.thenComparingInt(AcademicPeriod::term);

	@Override
	public int compareTo(AcademicPeriod other) {
		return ORDER.compare(this, other);
	}

	public static Optional<AcademicPeriod> latest(Collection<AcademicPeriod> periods) {
		return periods.stream().max(ORDER);
	}

}
