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
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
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
		out.append("Today is ").append(context.today().format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)))
				.append(" (Asia/Almaty).\n");
		student(out, context);
		freshness(out, context);
		risk(out, context);
		formula(out, context.formula());
		trend(out, context.risk().trend());
		thisTerm(out, context);
		record(out, context);
		studyPlan(out, context);
		week(out, context.schedule());
		alerts(out, context.alerts());
		return out.toString();
	}

	private static void student(StringBuilder out, StudentContext c) {
		out.append("\nSTUDENT\n");
		if (c.firstName() != null) {
			out.append("- First name: ").append(c.firstName()).append('\n');
		}
		out.append("- Program: ").append(text(c.program())).append('\n');
		out.append("- Faculty: ").append(text(c.faculty())).append('\n');
		out.append("- Year of study: ").append(c.studyYear() != null ? c.studyYear() : UNKNOWN).append('\n');
		out.append("- Place: ").append(text(c.grantType())).append('\n');
	}

	private static void freshness(StringBuilder out, StudentContext c) {
		StudentContext.Freshness f = c.freshness();
		out.append("\nDATA FRESHNESS\n");
		out.append("- SDU connection: ").append(f.connected() ? "active" : "not active, data may be out of date").append('\n');
		out.append("- Last complete sync: ").append(dateTime(f.lastSuccessAt())).append('\n');
		out.append("- Data that failed to update in the last sync: ")
				.append(f.failedDatasets() == null || f.failedDatasets().isEmpty() ? "none" : String.join(", ", f.failedDatasets()))
				.append('\n');
	}

	private static void risk(StringBuilder out, StudentContext c) {
		StudentContext.Risk r = c.risk();
		RiskEvaluator.Config cfg = c.formula();
		out.append("\nRISK NOW (computed by a fixed formula, not by AI)\n");
		if (r.score() == null || r.level() == null) {
			out.append("- Not computed yet: not enough data from SDU.\n");
			return;
		}
		out.append("- Score: ").append(whole(r.score())).append(" out of 100, level: ").append(level(r.level())).append('\n');
		out.append("- Computed on: ").append(dateTime(r.computedAt())).append('\n');
		if (!c.freshness().riskUpToDate()) {
			out.append("- Note: the score was computed on ").append(date(r.computedAt()))
					.append("; some data has changed since and the score has not been updated yet.\n");
		}
		if (r.drivers() == null || r.drivers().isEmpty()) {
			out.append("- Parts of the score: none, no metric has data.\n");
			return;
		}
		out.append("- Parts of the score, largest first:\n");
		for (RiskDriverResponse d : r.drivers()) {
			out.append("  - ").append(driver(d, cfg)).append('\n');
		}
	}

	private static String driver(RiskDriverResponse d, RiskEvaluator.Config cfg) {
		String head = metricName(d.metric()) + " [" + d.metric() + "]: " + whole(d.points()) + " points, level " + level(d.level()) + "; ";
		return head + switch (d.metric()) {
			case RiskEvaluator.ABSENCE -> "highest share of classes missed is " + percent(d.courseValue()) + " in " + text(d.course())
					+ " (warning at " + percent(d.warn()) + ", critical limit " + percent(d.crit()) + ")";
			case RiskEvaluator.CURRENT_GRADE -> "average current grade " + number(d.value(), 1) + " this term; lowest is "
					+ text(d.course()) + " with " + number(d.courseValue(), 1) + " (warning below " + number(d.warn(), 0)
					+ ", critical below " + number(d.crit(), 0) + ")";
			default -> "cumulative GPA " + number(d.value(), 2) + " (warning below " + number(d.warn(), 2)
					+ ", critical below " + number(d.crit(), 2) + ")";
		};
	}

	private static void formula(StringBuilder out, RiskEvaluator.Config cfg) {
		out.append("\nRISK FORMULA\n");
		out.append("- Weights: absences ").append(whole(cfg.absenceWeight())).append("%, current grades ")
				.append(whole(cfg.gradeWeight())).append("%, GPA ").append(whole(cfg.gpaWeight())).append("%\n");
		out.append("- Level: medium from ").append(whole(cfg.mediumThreshold())).append(", high from ")
				.append(whole(cfg.highThreshold())).append(" points\n");
	}

	private static void trend(StringBuilder out, List<RiskPointResponse> trend) {
		out.append("\nRISK TREND (only changes are stored)\n");
		if (trend == null || trend.isEmpty()) {
			out.append("- No history yet.\n");
			return;
		}
		for (RiskPointResponse p : trend) {
			out.append("- ").append(date(p.computedAt())).append(": ").append(whole(p.score())).append(" (")
					.append(level(p.level())).append(")\n");
		}
		out.append("- Direction: ").append(direction(trend)).append('\n');
	}

	static String direction(List<RiskPointResponse> trend) {
		if (trend.size() < 2) {
			return "flat";
		}
		int cmp = trend.getLast().score().compareTo(trend.get(trend.size() - 2).score());
		return cmp > 0 ? "rising" : cmp < 0 ? "falling" : "flat";
	}

	private static void thisTerm(StringBuilder out, StudentContext c) {
		RiskEvaluator.Config cfg = c.formula();
		out.append("\nTHIS TERM");
		if (c.period() != null) {
			out.append(" (").append(c.period().year()).append('-').append(c.period().year() + 1).append(", term ")
					.append(c.period().term()).append(')');
		}
		out.append('\n');
		if (c.courses() == null || c.courses().isEmpty()) {
			out.append("- No courses with grades or absences this term.\n");
			return;
		}
		for (CourseStatusResponse course : c.courses()) {
			out.append("- ").append(text(course.lesson())).append(": grade ").append(number(course.grade(), 1))
					.append(", letter ").append(text(course.letterGrade()))
					.append(", credits ").append(number(course.credits(), 0))
					.append(", share of classes missed ").append(absence(course.absencePercent(), cfg))
					.append(", course risk ").append(course.riskLevel() != null ? level(course.riskLevel()) : UNKNOWN)
					.append('\n');
		}
	}

	private static String absence(BigDecimal percent, RiskEvaluator.Config cfg) {
		if (percent == null) {
			return UNKNOWN;
		}
		String status = percent.compareTo(cfg.absenceCrit()) >= 0 ? "at or over the critical limit"
				: percent.compareTo(cfg.absenceWarn()) >= 0 ? "past the warning level" : "safe";
		BigDecimal left = cfg.absenceCrit().subtract(percent).max(BigDecimal.ZERO);
		return percent(percent) + " (" + status + "; " + left.stripTrailingZeros().toPlainString() + " percentage points left before the "
				+ percent(cfg.absenceCrit()) + " limit)";
	}

	private static void record(StringBuilder out, StudentContext c) {
		StudentContext.Record r = c.record();
		out.append("\nRECORD (transcript)\n");
		out.append("- Cumulative GPA: ").append(number(r.cumulativeGpa(), 2)).append('\n');
		out.append("- Credits earned: ").append(r.totalCredits() != null ? r.totalCredits() : UNKNOWN)
				.append(", ECTS: ").append(r.totalEcts() != null ? r.totalEcts() : UNKNOWN).append('\n');
		List<TranscriptRecordResponse> transcript = c.transcript() == null ? List.of() : c.transcript();
		long semesters = transcript.stream().map(TranscriptRecordResponse::semester).filter(Objects::nonNull).distinct().count();
		out.append("- Semesters in the transcript: ").append(semesters).append('\n');
		List<String> low = transcript.stream()
				.filter(t -> t.gradePoint() != null && t.gradePoint().compareTo(LOW_GRADE_POINT) < 0)
				.map(t -> text(t.courseName()) + " (semester " + t.semester() + ", " + text(t.letterGrade()) + ")")
				.toList();
		out.append("- Courses with a grade point below 2.00: ").append(low.isEmpty() ? "none" : String.join("; ", low)).append('\n');
	}

	private static void studyPlan(StringBuilder out, StudentContext c) {
		List<CurriculumCourseResponse> plan = c.studyPlan() == null ? List.of() : c.studyPlan();
		out.append("\nSTUDY PLAN (as SDU returns it; not a statement of the degree's official requirements)\n");
		if (plan.isEmpty()) {
			out.append("- ").append(UNKNOWN).append('\n');
			return;
		}
		long passed = plan.stream().filter(p -> Boolean.TRUE.equals(p.passed())).count();
		BigDecimal listedCredits = sum(plan.stream().map(CurriculumCourseResponse::credits).toList());
		BigDecimal passedCredits = sum(plan.stream().filter(p -> Boolean.TRUE.equals(p.passed()))
				.map(CurriculumCourseResponse::credits).toList());
		out.append("- Courses listed: ").append(plan.size()).append(", passed: ").append(passed).append('\n');
		out.append("- Credits listed: ").append(whole(listedCredits)).append(", passed: ").append(whole(passedCredits)).append('\n');
		int lastSemester = c.transcript() == null ? 0 : c.transcript().stream()
				.map(TranscriptRecordResponse::semester).filter(Objects::nonNull).max(Integer::compare).orElse(0);
		String next = plan.stream()
				.filter(p -> p.semester() != null && p.semester() == lastSemester + 1)
				.map(p -> text(p.courseName()))
				.collect(Collectors.joining("; "));
		if (!next.isEmpty()) {
			out.append("- Next semester (").append(lastSemester + 1).append("): ").append(next).append('\n');
		}
	}

	private static void week(StringBuilder out, List<ScheduleEntryResponse> schedule) {
		out.append("\nWEEKLY TIMETABLE\n");
		if (schedule == null || schedule.isEmpty()) {
			out.append("- ").append(UNKNOWN).append('\n');
			return;
		}
		schedule.stream()
				.sorted(Comparator.comparing((ScheduleEntryResponse s) -> text(s.dayOfWeek()))
						.thenComparing(s -> text(s.startTime())))
				.forEach(s -> out.append("- ").append(text(s.dayOfWeek())).append(' ')
						.append(text(s.startTime())).append('-').append(text(s.endTime())).append(": ")
						.append(text(s.courseName() != null ? s.courseName() : s.courseCode()))
						.append(s.lessonType() != null ? " (" + s.lessonType() + ")" : "")
						.append(", ").append(Boolean.TRUE.equals(s.isOnline()) ? "online" : "room " + text(s.room()))
						.append('\n'));
	}

	private static void alerts(StringBuilder out, List<StudentContext.Alert> alerts) {
		out.append("\nRECENT ALERTS\n");
		if (alerts == null || alerts.isEmpty()) {
			out.append("- none\n");
			return;
		}
		for (StudentContext.Alert a : alerts) {
			out.append("- ").append(date(a.createdAt())).append(": ").append(text(a.title()))
					.append(a.read() ? "" : " (unread)").append('\n');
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

	private static String text(String value) {
		return value == null || value.isBlank() ? UNKNOWN : value.trim();
	}

	private static String whole(BigDecimal value) {
		return value == null ? UNKNOWN : value.setScale(0, RoundingMode.HALF_UP).toPlainString();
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
