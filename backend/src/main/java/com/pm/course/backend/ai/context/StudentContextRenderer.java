package com.pm.course.backend.ai.context;

import com.pm.course.backend.dto.response.CourseStatusResponse;
import com.pm.course.backend.dto.response.CurriculumCourseResponse;
import com.pm.course.backend.dto.response.RiskDriverResponse;
import com.pm.course.backend.dto.response.RiskPointResponse;
import com.pm.course.backend.dto.response.ScheduleEntryResponse;
import com.pm.course.backend.dto.response.TranscriptRecordResponse;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.util.RiskEvaluator;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Writes a {@link StudentContext} as compact, labelled text for a prompt (AI_ASSISTANT §1.3). This and the
 * context record are the one place that decides what leaves the server. Rules: a missing value is "unknown",
 * never 0; absences are the share of classes missed; dates are absolute, in Asia/Almaty.
 */
public final class StudentContextRenderer {

	static final String UNKNOWN = "unknown (not provided by SDU)";
	private static final BigDecimal LOW_GRADE_POINT = new BigDecimal("2.00");
	private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
			.withZone(StudentContextBuilder.ZONE);
	private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("d MMM yyyy HH:mm", Locale.ENGLISH)
			.withZone(StudentContextBuilder.ZONE);

	private StudentContextRenderer() {
	}

	public static String render(StudentContext context) {
		StringBuilder out = new StringBuilder();
		out.append("Today is ").append(context.today().format(DateTimeFormatter.ofPattern("EEEE, d MMM yyyy", Locale.ENGLISH)))
				.append(" (Asia/Almaty).\n");
		student(out, context);
		freshness(out, context.freshness());
		risk(out, context);
		formula(out, context.formula());
		trend(out, context.risk().trend());
		thisTerm(out, context);
		record(out, context);
		studyPlan(out, context);
		week(out, context.schedule());
		alerts(out, context.alerts());
		notes(out, context.interventions());
		return out.toString();
	}

	private static void student(StringBuilder out, StudentContext context) {
		out.append("\nSTUDENT\n");
		if (context.firstName() != null) {
			out.append("- First name: ").append(text(context.firstName())).append('\n');
		}
		out.append("- Program: ").append(text(context.program())).append('\n');
		out.append("- Faculty: ").append(text(context.faculty())).append('\n');
		out.append("- Year of study: ").append(context.studyYear() != null ? context.studyYear() : UNKNOWN).append('\n');
		out.append("- Place: ").append(text(context.grantType())).append('\n');
	}

	private static void freshness(StringBuilder out, StudentContext.Freshness freshness) {
		out.append("\nDATA FRESHNESS\n");
		out.append("- SDU connection: ").append(freshness.connected() ? "active" : "not active, data may be out of date").append('\n');
		out.append("- Last complete sync: ").append(dateTime(freshness.lastSuccessAt())).append('\n');
		List<String> failed = freshness.failedDatasets();
		out.append("- Data that failed to update in the last sync: ")
				.append(failed == null || failed.isEmpty() ? "none" : String.join(", ", failed)).append('\n');
	}

	private static void risk(StringBuilder out, StudentContext context) {
		StudentContext.Risk risk = context.risk();
		out.append("\nRISK NOW (computed by a fixed formula, not by AI)\n");
		if (risk.score() == null || risk.level() == null) {
			out.append("- Not computed yet: not enough data from SDU.\n");
			return;
		}
		out.append("- Score: ").append(whole(risk.score())).append(" out of 100, level: ").append(level(risk.level())).append('\n');
		out.append("- Computed on: ").append(dateTime(risk.computedAt())).append('\n');
		boolean upToDate = context.freshness().riskUpToDate();
		if (!upToDate) {
			out.append("- Note: the score was computed on ").append(date(risk.computedAt()))
					.append("; some data has changed since and the score has not been updated yet.\n");
		}
		if (risk.drivers() == null || risk.drivers().isEmpty()) {
			out.append("- Parts of the score: none, no metric has data.\n");
			return;
		}
		// The parts are recomputed from the current data, so they match the stored score only while it is up to date
		out.append(upToDate ? "- Parts of the score, largest first:\n"
				: "- Parts computed from the current data (may not add up to the stored score), largest first:\n");
		for (RiskDriverResponse driver : risk.drivers()) {
			out.append("  - ").append(driver(driver)).append('\n');
		}
	}

	private static String driver(RiskDriverResponse driver) {
		String head = metricName(driver.metric()) + " [" + driver.metric() + "]: " + whole(driver.points()) + " points, level "
				+ level(driver.level()) + "; ";
		return head + switch (driver.metric()) {
			case RiskEvaluator.ABSENCE -> "highest share of classes missed is " + percent(driver.courseValue()) + " in "
					+ text(driver.course()) + " (warning at " + percent(driver.warn()) + ", critical limit " + percent(driver.crit()) + ")";
			case RiskEvaluator.CURRENT_GRADE -> "average current grade " + number(driver.value(), 1) + " this term; lowest is "
					+ text(driver.course()) + " with " + number(driver.courseValue(), 1) + " (warning below " + number(driver.warn(), 0)
					+ ", critical below " + number(driver.crit(), 0) + ")";
			default -> "cumulative GPA " + number(driver.value(), 2) + " (warning below " + number(driver.warn(), 2)
					+ ", critical below " + number(driver.crit(), 2) + ")";
		};
	}

	private static void formula(StringBuilder out, RiskEvaluator.Config config) {
		out.append("\nRISK FORMULA\n");
		out.append("- Weights: absences ").append(whole(config.absenceWeight())).append("%, current grades ")
				.append(whole(config.gradeWeight())).append("%, GPA ").append(whole(config.gpaWeight())).append("%\n");
		out.append("- Level: medium from ").append(whole(config.mediumThreshold())).append(", high from ")
				.append(whole(config.highThreshold())).append(" points\n");
		out.append("- Absences part: the highest share of classes missed in one course this term; warning at ")
				.append(percent(config.absenceWarn())).append(", critical at ").append(percent(config.absenceCrit())).append('\n');
		out.append("- Current grades part: the average of this term's grades; warning at or below ").append(whole(config.gradeWarn()))
				.append(", critical at or below ").append(whole(config.gradeCrit())).append('\n');
		out.append("- GPA part: the cumulative GPA; warning at or below ").append(number(config.gpaWarn(), 2))
				.append(", critical at or below ").append(number(config.gpaCrit(), 2)).append('\n');
		out.append("- Each part goes from 0 (best) through 50 (at the warning value) to 100 (at the critical value or past it); ")
				.append("the score is their weighted average. A part without data is left out and the weights of the others grow.\n");
	}

	private static void trend(StringBuilder out, List<RiskPointResponse> trend) {
		out.append("\nRISK TREND (only changes are stored)\n");
		if (trend == null || trend.isEmpty()) {
			out.append("- No history yet.\n");
			return;
		}
		for (RiskPointResponse point : trend) {
			out.append("- ").append(date(point.computedAt())).append(": ").append(whole(point.score())).append(" (")
					.append(level(point.level())).append(")\n");
		}
		out.append("- Direction: ").append(direction(trend)).append('\n');
	}

	static String direction(List<RiskPointResponse> trend) {
		if (trend.size() < 2) {
			return "flat";
		}
		int comparison = trend.getLast().score().compareTo(trend.get(trend.size() - 2).score());
		return comparison > 0 ? "rising" : comparison < 0 ? "falling" : "flat";
	}

	private static void thisTerm(StringBuilder out, StudentContext context) {
		out.append("\nTHIS TERM");
		if (context.period() != null) {
			out.append(" (").append(context.period().year()).append('-').append(context.period().year() + 1).append(", term ")
					.append(context.period().term()).append(')');
		}
		out.append('\n');
		if (context.courses() == null || context.courses().isEmpty()) {
			out.append("- No courses with grades or absences this term.\n");
			return;
		}
		for (CourseStatusResponse course : context.courses()) {
			out.append("- ").append(text(course.lesson())).append(": grade ").append(number(course.grade(), 1))
					.append(", letter ").append(text(course.letterGrade()))
					.append(", credits ").append(number(course.credits(), 0))
					.append(", share of classes missed ").append(absence(course.absencePercent(), context.formula()))
					.append(", course risk ").append(course.riskLevel() != null ? level(course.riskLevel()) : UNKNOWN)
					.append('\n');
		}
	}

	private static String absence(BigDecimal percent, RiskEvaluator.Config config) {
		if (percent == null) {
			return UNKNOWN;
		}
		String status = percent.compareTo(config.absenceCrit()) >= 0 ? "at or over the critical limit"
				: percent.compareTo(config.absenceWarn()) >= 0 ? "past the warning level" : "safe";
		BigDecimal left = config.absenceCrit().subtract(percent).max(BigDecimal.ZERO);
		return percent(percent) + " (" + status + "; " + left.stripTrailingZeros().toPlainString()
				+ " percentage points left before the " + percent(config.absenceCrit()) + " limit)";
	}

	private static void record(StringBuilder out, StudentContext context) {
		StudentContext.Record record = context.record();
		out.append("\nRECORD (transcript)\n");
		out.append("- Cumulative GPA: ").append(number(record.cumulativeGpa(), 2)).append('\n');
		out.append("- Credits earned: ").append(record.totalCredits() != null ? record.totalCredits() : UNKNOWN)
				.append(", ECTS: ").append(record.totalEcts() != null ? record.totalEcts() : UNKNOWN).append('\n');
		List<TranscriptRecordResponse> transcript = context.transcript() == null ? List.of() : context.transcript();
		if (transcript.isEmpty()) {
			// Not synced (or failed) is not the same as an empty record
			out.append("- Transcript rows: ").append(UNKNOWN).append('\n');
			return;
		}
		long semesters = transcript.stream().map(TranscriptRecordResponse::semester).filter(Objects::nonNull).distinct().count();
		out.append("- Semesters in the transcript: ").append(semesters).append('\n');
		List<String> low = transcript.stream()
				.filter(row -> row.gradePoint() != null && row.gradePoint().compareTo(LOW_GRADE_POINT) < 0)
				.map(row -> text(row.courseName()) + " (semester " + row.semester() + ", " + text(row.letterGrade()) + ")")
				.toList();
		out.append("- Courses with a grade point below 2.00: ").append(low.isEmpty() ? "none" : String.join("; ", low)).append('\n');
		bySemester(transcript, TranscriptRecordResponse::semester).forEach((semester, rows) -> {
			out.append("- Semester ").append(semesterName(semester)).append(", GPA ").append(number(gpa(rows), 2)).append(":\n");
			rows.forEach(row -> out.append("  - ").append(text(row.courseName() != null ? row.courseName() : row.courseCode()))
					.append(": ").append(result(row))
					.append(row.credits() != null ? ", " + exact(row.credits()) + " credits" : "").append('\n'));
		});
	}

	/** A course's result with the Record page's fallbacks; pass/fail courses have no letter and no percentage. */
	private static String result(TranscriptRecordResponse row) {
		String letter = isEmpty(row.letterGrade()) ? row.traditionalGrade() : row.letterGrade();
		String percent = row.gradePercent() != null ? exact(row.gradePercent()) + " of 100" : null;
		String grade = isEmpty(row.grade()) || row.grade().equals(letter) ? null : text(row.grade());
		String value = percent != null ? percent : grade;
		if (isEmpty(letter)) {
			return value != null ? value : UNKNOWN;
		}
		return text(letter) + (value != null ? ", " + value : "");
	}

	private static boolean isEmpty(String value) {
		return value == null || value.isBlank();
	}

	/** Credit-weighted GPA of some transcript rows, as on the Record page; null when none has points and credits. */
	static BigDecimal gpa(List<TranscriptRecordResponse> rows) {
		BigDecimal points = BigDecimal.ZERO;
		BigDecimal credits = BigDecimal.ZERO;
		for (TranscriptRecordResponse row : rows) {
			if (row.gradePoint() != null && row.credits() != null && row.credits().signum() > 0) {
				points = points.add(row.gradePoint().multiply(row.credits()));
				credits = credits.add(row.credits());
			}
		}
		return credits.signum() == 0 ? null : points.divide(credits, 2, RoundingMode.HALF_UP);
	}

	/** Rows by semester, in order; rows without a semester come last, under the key {@code Integer.MAX_VALUE}. */
	private static <T> Map<Integer, List<T>> bySemester(List<T> rows, Function<T, Integer> semester) {
		return rows.stream().collect(Collectors.groupingBy(
				row -> Objects.requireNonNullElse(semester.apply(row), Integer.MAX_VALUE), TreeMap::new, Collectors.toList()));
	}

	private static String semesterName(int semester) {
		return semester == Integer.MAX_VALUE ? UNKNOWN : String.valueOf(semester);
	}

	private static void studyPlan(StringBuilder out, StudentContext context) {
		List<CurriculumCourseResponse> plan = context.studyPlan() == null ? List.of() : context.studyPlan();
		out.append("\nSTUDY PLAN (as SDU returns it; not a statement of the degree's official requirements)\n");
		if (plan.isEmpty()) {
			out.append("- ").append(UNKNOWN).append('\n');
			return;
		}
		long passed = plan.stream().filter(course -> Boolean.TRUE.equals(course.passed())).count();
		BigDecimal listedCredits = sum(plan.stream().map(CurriculumCourseResponse::credits).toList());
		BigDecimal passedCredits = sum(plan.stream().filter(course -> Boolean.TRUE.equals(course.passed()))
				.map(CurriculumCourseResponse::credits).toList());
		out.append("- Courses listed: ").append(plan.size()).append(", passed: ").append(passed).append('\n');
		out.append("- Credits listed: ").append(whole(listedCredits)).append(", passed: ").append(whole(passedCredits)).append('\n');
		// The next semester follows the last one in the transcript; without a transcript it is not known
		List<TranscriptRecordResponse> transcript = context.transcript() == null ? List.of() : context.transcript();
		transcript.stream().map(TranscriptRecordResponse::semester).filter(Objects::nonNull).max(Integer::compare)
				.ifPresent(lastSemester -> {
					String next = plan.stream()
							.filter(course -> course.semester() != null && course.semester() == lastSemester + 1)
							.map(course -> text(course.courseName()))
							.collect(Collectors.joining("; "));
					if (!next.isEmpty()) {
						out.append("- Next semester (").append(lastSemester + 1).append("): ").append(next).append('\n');
					}
				});
		List<CurriculumCourseResponse> left = plan.stream().filter(course -> !Boolean.TRUE.equals(course.passed())).toList();
		// Includes courses whose result SDU leaves out, so it does not say "not passed"
		out.append("- Not marked as passed by SDU (also this term's and future courses), by semester of the plan; ")
				.append("courses of one elective group may be alternatives:").append(left.isEmpty() ? " none" : "").append('\n');
		bySemester(left, CurriculumCourseResponse::semester).forEach((semester, courses) ->
				out.append("  - Semester ").append(semesterName(semester)).append(": ")
						.append(courses.stream().map(StudentContextRenderer::plannedCourse).collect(Collectors.joining("; "))).append('\n'));
	}

	private static String plannedCourse(CurriculumCourseResponse course) {
		return text(course.courseName() != null ? course.courseName() : course.courseCode())
				+ (course.ects() != null ? " (" + exact(course.ects()) + " ECTS)" : "")
				// Courses of one elective group may be a choice, so the group is named
				+ (isEmpty(course.courseType()) ? "" : " [" + text(course.courseType()) + "]")
				+ (isEmpty(course.electiveGroup()) ? "" : " [elective group " + text(course.electiveGroup()) + "]")
				+ (isEmpty(course.requisites()) ? "" : " [requires " + text(course.requisites()) + "]");
	}

	private static void week(StringBuilder out, List<ScheduleEntryResponse> schedule) {
		out.append("\nWEEKLY TIMETABLE\n");
		if (schedule == null || schedule.isEmpty()) {
			out.append("- ").append(UNKNOWN).append('\n');
			return;
		}
		schedule.stream()
				.sorted(Comparator.comparing((ScheduleEntryResponse entry) -> dayNumber(entry.dayOfWeek()))
						.thenComparing(entry -> time(entry.startTime())))
				.forEach(entry -> out.append("- ").append(dayName(entry.dayOfWeek())).append(' ')
						.append(time(entry.startTime())).append('-').append(time(entry.endTime())).append(": ")
						.append(text(entry.courseName() != null ? entry.courseName() : entry.courseCode()))
						.append(entry.lessonType() != null ? " (" + text(entry.lessonType()) + ")" : "")
						.append(", ").append(Boolean.TRUE.equals(entry.isOnline()) ? "online" : "room " + text(entry.room()))
						.append('\n'));
	}

	/** Weekday name beginnings in English, Russian and Kazakh, as on the timetable page (SchedulePage.tsx). */
	private static final Map<String, Integer> DAY_ALIASES = Map.ofEntries(
			Map.entry("mon", 1), Map.entry("tue", 2), Map.entry("wed", 3), Map.entry("thu", 4), Map.entry("fri", 5),
			Map.entry("sat", 6), Map.entry("sun", 7),
			Map.entry("пон", 1), Map.entry("вто", 2), Map.entry("сре", 3), Map.entry("чет", 4), Map.entry("пят", 5),
			Map.entry("суб", 6), Map.entry("вос", 7),
			Map.entry("пн", 1), Map.entry("вт", 2), Map.entry("ср", 3), Map.entry("чт", 4), Map.entry("пт", 5),
			Map.entry("сб", 6), Map.entry("вс", 7),
			Map.entry("дүй", 1), Map.entry("сей", 2), Map.entry("сәр", 3), Map.entry("бей", 4), Map.entry("жұм", 5),
			Map.entry("сен", 6), Map.entry("жек", 7));

	/**
	 * SDU sends the weekday as a number (1 = Monday) or as a name; anything unknown sorts last. Same rule as the
	 * timetable page.
	 */
	static int dayNumber(String day) {
		if (day == null || day.isBlank()) {
			return 8;
		}
		String value = day.trim().toLowerCase(Locale.ROOT);
		if (value.matches("[1-7]")) {
			return Integer.parseInt(value);
		}
		Integer byThree = value.length() >= 3 ? DAY_ALIASES.get(value.substring(0, 3)) : null;
		Integer byTwo = value.length() >= 2 ? DAY_ALIASES.get(value.substring(0, 2)) : null;
		return byThree != null ? byThree : byTwo != null ? byTwo : 8;
	}

	private static String dayName(String day) {
		int number = dayNumber(day);
		return number <= 7 ? DayOfWeek.of(number).getDisplayName(TextStyle.FULL, Locale.ENGLISH) : text(day);
	}

	/** "9:00" and "09:00:00" both become "09:00", so times sort and read the same way. */
	static String time(String value) {
		if (value == null || !value.trim().matches("\\d{1,2}:\\d{2}(:\\d{2})?")) {
			return text(value);
		}
		String[] parts = value.trim().split(":");
		return String.format("%02d:%s", Integer.parseInt(parts[0]), parts[1]);
	}

	private static void alerts(StringBuilder out, List<StudentContext.Alert> alerts) {
		out.append("\nRECENT ALERTS\n");
		if (alerts == null || alerts.isEmpty()) {
			out.append("- none\n");
			return;
		}
		for (StudentContext.Alert alert : alerts) {
			out.append("- ").append(date(alert.createdAt())).append(": ").append(text(alert.title()))
					.append(alert.read() ? "" : " (unread)").append('\n');
		}
	}

	/** Only in the advisor's context, and only when there are notes. */
	private static void notes(StringBuilder out, List<StudentContext.Note> notes) {
		if (notes == null || notes.isEmpty()) {
			return;
		}
		out.append("\nADVISOR FOLLOW-UPS (newest first, written by advisors)\n");
		for (StudentContext.Note note : notes) {
			out.append("- ").append(date(note.createdAt())).append(note.isOpen() ? " (open): " : " (resolved): ")
					.append(text(note.note()));
			if (note.outcome() != null) {
				out.append(" Outcome: ").append(text(note.outcome()));
			}
			out.append('\n');
		}
	}

	private static String metricName(String metric) {
		return switch (metric) {
			case RiskEvaluator.ABSENCE -> "Absences";
			case RiskEvaluator.CURRENT_GRADE -> "Current grades";
			case RiskEvaluator.GPA -> "GPA";
			default -> metric;
		};
	}

	private static String level(RiskLevel level) {
		return level.name().toLowerCase(Locale.ROOT);
	}

	/** Text from outside, on one line and with look-alike angle brackets, so it cannot look like another line or the end of the data. */
	private static String text(String value) {
		return value == null || value.isBlank() ? UNKNOWN
				: value.trim().replaceAll("\\s+", " ").replace('<', '＜').replace('>', '＞');
	}

	private static String whole(BigDecimal value) {
		return value == null ? UNKNOWN : value.setScale(0, RoundingMode.HALF_UP).toPlainString();
	}

	/** Without rounding: 49.5 must not read as 50. */
	private static String exact(BigDecimal value) {
		return value.stripTrailingZeros().toPlainString();
	}

	private static String number(BigDecimal value, int digits) {
		return value == null ? UNKNOWN : value.setScale(digits, RoundingMode.HALF_UP).toPlainString();
	}

	private static String percent(BigDecimal value) {
		return value == null ? UNKNOWN : value.stripTrailingZeros().toPlainString() + "%";
	}

	private static String date(Instant value) {
		return value == null ? "unknown" : DATE.format(value);
	}

	private static String dateTime(Instant value) {
		return value == null ? "never" : DATE_TIME.format(value);
	}

	private static BigDecimal sum(List<BigDecimal> values) {
		return values.stream().filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
	}

}
