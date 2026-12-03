package com.pm.course.backend.controller;

import com.pm.course.backend.ai.insight.InsightService;
import com.pm.course.backend.dto.request.AdviseeFilter;
import com.pm.course.backend.dto.request.InterventionRequest;
import com.pm.course.backend.dto.request.InterventionResolveRequest;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.service.InterventionService;
import com.pm.course.backend.service.StudentDataService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.web.PagedModel;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * An advisor sees only the students assigned to them.
 */
@RestController
@RequestMapping("/advisor")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADVISOR')")
public class AdvisorController {

	private final AdvisorService advisorService;
	private final StudentDataService studentDataService;
	private final InsightService insightService;
	private final InterventionService interventionService;

	/** One page of the advisor's students: {@code search} name or SDU id, {@code level}, {@code isDataStale}, {@code sort=risk|name}. */
	@GetMapping("/students")
	public ResponseEntity<ApiResponse<PagedModel<AdvisorStudentResponse>>> getStudents(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(required = false) String search,
			@RequestParam(required = false) RiskLevel level,
			@RequestParam(defaultValue = "false") boolean isDataStale,
			@RequestParam(defaultValue = "risk") String sort,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		AdviseeFilter filter = new AdviseeFilter(search, level, isDataStale, sort, page, size);
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(advisorService.getAdvisees(me.getId(), filter))));
	}

	/** One page of the user's alerts, newest first; {@code isRead=false} keeps the unread ones (US17). */
	@GetMapping("/alerts")
	public ResponseEntity<ApiResponse<PagedModel<AlertResponse>>> getAlerts(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(required = false) Boolean isRead,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(studentDataService.getAlertPage(me.getId(), isRead, page, size))));
	}

	/** One course of an assigned student: the same page the student has (US11). */
	@GetMapping("/students/{studentId}/course")
	public ResponseEntity<ApiResponse<CourseDetailResponse>> getCourseDetail(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId,
			@RequestParam String lesson,
			@RequestParam(required = false) Integer year,
			@RequestParam(required = false) Integer term
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getCourseDetail(studentId, lesson, year, term)));
	}

	@GetMapping("/students/{studentId}/absence-limits")
	public ResponseEntity<ApiResponse<AbsenceLimitResponse>> getAbsenceLimits(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getAbsenceLimits(studentId)));
	}

	@GetMapping("/students/{studentId}/schedule")
	public ResponseEntity<ApiResponse<DatasetResponse<ScheduleEntryResponse>>> getSchedule(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getSchedule(studentId)));
	}

	@GetMapping("/students/{studentId}/curriculum")
	public ResponseEntity<ApiResponse<DatasetResponse<CurriculumCourseResponse>>> getCurriculum(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getCurriculum(studentId)));
	}

	/** A student's interventions, open first, then newest (US19). */
	@GetMapping("/students/{studentId}/interventions")
	public ResponseEntity<ApiResponse<PagedModel<InterventionResponse>>> getInterventions(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(interventionService.listForStudent(me.getId(), studentId, page, size))));
	}

	@PostMapping("/students/{studentId}/interventions")
	public ResponseEntity<ApiResponse<InterventionResponse>> createIntervention(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId,
			@Valid @RequestBody InterventionRequest request
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(ApiResponse.success(interventionService.create(me.getId(), studentId, request.note())));
	}

	@PatchMapping("/interventions/{interventionId}/resolve")
	public ResponseEntity<ApiResponse<InterventionResponse>> resolveIntervention(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID interventionId,
			@Valid @RequestBody InterventionResolveRequest request
	) {
		return ResponseEntity.ok(ApiResponse.success(interventionService.resolve(me.getId(), interventionId, request.outcome())));
	}

	/** The advisor's open interventions across students, oldest first (Follow-ups page). */
	@GetMapping("/interventions")
	public ResponseEntity<ApiResponse<PagedModel<InterventionResponse>>> getOpenInterventions(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(interventionService.listOpen(me.getId(), page, size))));
	}

	@GetMapping("/students/{studentId}")
	public ResponseEntity<ApiResponse<StudentDashboardResponse>> getStudent(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getDashboard(studentId)));
	}

	@GetMapping("/students/{studentId}/grades")
	public ResponseEntity<ApiResponse<DatasetResponse<GradeResponse>>> getGrades(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId,
			@RequestParam(required = false) Integer year,
			@RequestParam(required = false) Integer term
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getGrades(studentId, year, term)));
	}

	@GetMapping("/students/{studentId}/absences")
	public ResponseEntity<ApiResponse<DatasetResponse<AbsenceResponse>>> getAbsences(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId,
			@RequestParam(required = false) Integer year,
			@RequestParam(required = false) Integer term
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getAbsences(studentId, year, term)));
	}

	@GetMapping("/students/{studentId}/transcript")
	public ResponseEntity<ApiResponse<DatasetResponse<TranscriptRecordResponse>>> getTranscript(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getTranscript(studentId)));
	}

	/** The AI insight about an assigned student (US18). */
	@GetMapping("/students/{studentId}/insight")
	public ResponseEntity<ApiResponse<AdvisorInsightResponse>> getInsight(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		return ResponseEntity.ok(ApiResponse.success(insightService.getInsight(studentId)));
	}

	/** Starts a new AI insight about an assigned student; it appears in the GET once written. */
	@PostMapping("/students/{studentId}/insight")
	public ResponseEntity<ApiResponse<AdvisorInsightResponse>> requestInsight(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID studentId
	) {
		advisorService.checkAdvisee(me.getId(), studentId);
		insightService.requestInsight(studentId);
		return ResponseEntity.accepted().body(ApiResponse.success(insightService.getInsight(studentId)));
	}

}
