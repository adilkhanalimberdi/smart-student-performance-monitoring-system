package com.pm.course.backend.ai.context;

import com.pm.course.backend.dto.response.CourseStatusResponse;
import com.pm.course.backend.dto.response.CurriculumCourseResponse;
import com.pm.course.backend.dto.response.PeriodResponse;
import com.pm.course.backend.dto.response.RiskDriverResponse;
import com.pm.course.backend.dto.response.RiskPointResponse;
import com.pm.course.backend.dto.response.ScheduleEntryResponse;
import com.pm.course.backend.dto.response.TranscriptRecordResponse;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.util.RiskEvaluator;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Everything an AI model may know about one student (AI_ASSISTANT §1.3). It holds only allowed fields: no email,
 * SDU student id, user ids or advisor contacts (D6), and a first name only for the student's own chat. Missing
 * values stay null and are written as "unknown", never as zero.
 *
 * @param audience        who reads the answer
 * @param today           today's date in Asia/Almaty
 * @param firstName       the student's first name, only for {@link Audience#STUDENT} and only if it is a real name
 * @param program         study program
 * @param faculty         faculty
 * @param studyYear       year of study
 * @param grantType       grant or paid place, as SDU names it
 * @param freshness       how current the synced data is
 * @param risk            the stored risk score and what it is made of
 * @param formula         the risk formula the score was computed with
 * @param period          the current term, or null when no term has data
 * @param courses         this term's courses
 * @param record          transcript summary
 * @param transcript      transcript rows, oldest semester first
 * @param studyPlan       curriculum rows as SDU returns them
 * @param schedule        weekly timetable
 * @param alerts          latest alerts, newest first
 */
public record StudentContext(
		Audience audience,
		LocalDate today,
		String firstName,
		String program,
		String faculty,
		Integer studyYear,
		String grantType,
		Freshness freshness,
		Risk risk,
		RiskEvaluator.Config formula,
		PeriodResponse period,
		List<CourseStatusResponse> courses,
		Record record,
		List<TranscriptRecordResponse> transcript,
		List<CurriculumCourseResponse> studyPlan,
		List<ScheduleEntryResponse> schedule,
		List<Alert> alerts,
		/* The advisor's intervention notes (US19); always empty for the student's own context */
		List<Note> interventions
) {

	public enum Audience { STUDENT, ADVISOR }

	/**
	 * @param connected      the SDU connection works
	 * @param lastSuccessAt  last sync with no dataset left failing, or null
	 * @param failedDatasets datasets whose last sync failed (their older data is kept)
	 * @param riskUpToDate   every risk input synced and none is failing; false means the score may be stale
	 */
	public record Freshness(boolean connected, Instant lastSuccessAt, List<String> failedDatasets, boolean riskUpToDate) {}

	/**
	 * @param score      the stored score (0..100), or null before the first calculation
	 * @param level      the stored level
	 * @param computedAt when the score was last calculated, or null
	 * @param drivers    the parts of the score, largest first
	 * @param trend      the latest score changes, oldest first
	 */
	public record Risk(BigDecimal score, RiskLevel level, Instant computedAt, List<RiskDriverResponse> drivers,
					   List<RiskPointResponse> trend) {}

	/**
	 * @param cumulativeGpa credit-weighted GPA, null until the transcript is synced
	 * @param totalCredits  earned credits, null until the transcript is synced
	 * @param totalEcts     earned ECTS, null until the transcript is synced
	 */
	public record Record(BigDecimal cumulativeGpa, Integer totalCredits, Integer totalEcts) {}

	/** An alert the student received: what it said, when, and whether it was read. */
	public record Alert(String title, Instant createdAt, boolean read) {}

	/** An intervention an advisor logged: what was done, when, and how it ended (null while open). */
	public record Note(String note, Instant createdAt, boolean isOpen, String outcome) {}

}
