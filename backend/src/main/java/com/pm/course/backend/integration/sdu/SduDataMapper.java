package com.pm.course.backend.integration.sdu;

import com.pm.course.backend.integration.sdu.dto.*;
import com.pm.course.backend.model.entity.*;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static com.pm.course.backend.integration.sdu.SduValues.*;

/**
 * Converts SDU integration API rows into our entities. Rows without their identifying field are dropped.
 */
public final class SduDataMapper {

	private SduDataMapper() {
		// Utility class
	}

	public static List<StudentGrade> grades(UUID studentId, SduGradesResponse response) {
		return grades(studentId, response, null, null);
	}

	/**
	 * Rows without a year or term take the given ones: a one-term response may leave them out.
	 */
	public static List<StudentGrade> grades(UUID studentId, SduGradesResponse response, Integer year, Integer term) {
		Instant fetchedAt = instantOrNow(response.fetchedAt());
		return nullToEmpty(response.grades()).stream()
				.filter(g -> text(g.lesson()) != null && orElse(g.year(), year) != null && orElse(g.term(), term) != null)
				.map(g -> StudentGrade.builder()
						.studentId(studentId)
						.year(orElse(g.year(), year))
						.term(orElse(g.term(), term))
						.lesson(text(g.lesson(), 255))
						.grade(decimal(g.grade()))
						.letterGrade(text(g.letterGrade(), 8))
						.credits(decimal(g.credits()))
						.ects(decimal(g.ects()))
						.pfGrade(text(g.pfGrade(), 32))
						.finGrade(decimal(g.finGrade()))
						.fetchedAt(fetchedAt)
						.build())
				.toList();
	}

	public static List<StudentAttendance> attendance(UUID studentId, SduAttendanceResponse response) {
		return attendance(studentId, response, null, null);
	}

	/**
	 * Rows without a year or term take the given ones: a one-term response may leave them out.
	 */
	public static List<StudentAttendance> attendance(UUID studentId, SduAttendanceResponse response, Integer year, Integer term) {
		Instant fetchedAt = instantOrNow(response.fetchedAt());
		return nullToEmpty(response.attendance()).stream()
				.filter(a -> text(a.lesson()) != null && orElse(a.year(), year) != null && orElse(a.term(), term) != null)
				.map(a -> StudentAttendance.builder()
						.studentId(studentId)
						.year(orElse(a.year(), year))
						.term(orElse(a.term(), term))
						.lesson(text(a.lesson(), 255))
						.absencePercent(decimal(a.absencePercent()))
						.fetchedAt(fetchedAt)
						.build())
				.toList();
	}

	public static List<ScheduleEntry> schedule(UUID studentId, SduScheduleResponse response) {
		Instant fetchedAt = instantOrNow(response.fetchedAt());
		return nullToEmpty(response.schedule()).stream()
				.map(s -> ScheduleEntry.builder()
						.studentId(studentId)
						.year(s.year())
						.term(s.term())
						.courseCode(text(s.courseCode(), 64))
						.courseName(text(s.courseName(), 255))
						.section(text(s.section(), 64))
						.lessonType(text(s.lessonType(), 64))
						.dayOfWeek(text(s.dayOfWeek(), 32))
						.startTime(text(s.startTime(), 16))
						.endTime(text(s.endTime(), 16))
						.room(text(s.room(), 64))
						.building(text(s.building(), 255))
						.teacher(text(s.teacher(), 255))
						.isOnline(s.isOnline())
						.fetchedAt(fetchedAt)
						.build())
				.toList();
	}

	public static List<CurriculumCourse> curriculum(UUID studentId, SduCoursesResponse response) {
		Instant fetchedAt = instantOrNow(response.fetchedAt());
		return nullToEmpty(response.courses()).stream()
				.filter(c -> text(c.courseCode()) != null)
				.map(c -> CurriculumCourse.builder()
						.studentId(studentId)
						.semester(integer(c.semester()))
						.courseCode(text(c.courseCode(), 64))
						.courseName(text(c.courseName(), 255))
						.credits(decimal(c.credits()))
						.ects(decimal(c.ects()))
						.passed(c.passed())
						.courseType(text(c.courseType(), 64))
						.electiveGroup(text(c.electiveGroup(), 255))
						.theoryHours(integer(c.theoryHours()))
						.practiceHours(integer(c.practiceHours()))
						.requisites(text(c.requisites(), 1024))
						.status(text(c.status(), 64))
						.fetchedAt(fetchedAt)
						.build())
				.toList();
	}

	public static List<TranscriptRecord> transcript(UUID studentId, SduCoursesResponse response) {
		Instant fetchedAt = instantOrNow(response.fetchedAt());
		return nullToEmpty(response.courses()).stream()
				.filter(c -> text(c.courseCode()) != null)
				.map(c -> TranscriptRecord.builder()
						.studentId(studentId)
						.semester(integer(c.semester()))
						.courseCode(text(c.courseCode(), 64))
						.courseName(text(c.courseName(), 255))
						.credits(decimal(c.credits()))
						.ects(decimal(c.ects()))
						.grade(text(c.grade(), 32))
						.gradePercent(decimal(c.gradePercent()))
						.letterGrade(text(c.letterGrade(), 8))
						.gradePoint(decimal(c.gradePoint()))
						.traditionalGrade(text(c.traditionalGrade(), 64))
						.fetchedAt(fetchedAt)
						.build())
				.toList();
	}

	public static void applyAcademicProfile(StudentProfile profile, SduAcademicProfile academic) {
		profile.setProgram(text(academic.program(), 255));
		profile.setSduAdvisorName(text(academic.advisor(), 255));
		profile.setGrantType(text(academic.grantType(), 255));
		profile.setSduStatus(text(academic.sduStatus(), 255));
	}

	private static Integer orElse(Integer value, Integer fallback) {
		return value != null ? value : fallback;
	}

	private static <T> List<T> nullToEmpty(List<T> list) {
		return list == null ? List.of() : list.stream().filter(Objects::nonNull).toList();
	}

}
