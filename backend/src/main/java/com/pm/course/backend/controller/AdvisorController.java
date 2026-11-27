package com.pm.course.backend.controller;

import com.pm.course.backend.ai.insight.InsightService;
import com.pm.course.backend.dto.request.AdviseeFilter;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.service.StudentDataService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.web.PagedModel;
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
