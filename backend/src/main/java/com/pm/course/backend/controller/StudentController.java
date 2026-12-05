package com.pm.course.backend.controller;

import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.service.SduAuthService;
import com.pm.course.backend.service.SduSyncService;
import com.pm.course.backend.service.StudentDataDeletionService;
import com.pm.course.backend.service.StudentDataService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.web.PagedModel;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * The signed-in student's own SDU data. Data is served from our database; {@code POST /student/sdu/sync}
 * refreshes it from SDU.
 */
@RestController
@RequestMapping("/student")
@RequiredArgsConstructor
@PreAuthorize("hasRole('STUDENT')")
public class StudentController {

	private final StudentDataService studentDataService;
	private final SduSyncService sduSyncService;
	private final SduAuthService sduAuthService;
	private final StudentDataDeletionService studentDataDeletionService;

	@GetMapping("/dashboard")
	public ResponseEntity<ApiResponse<StudentDashboardResponse>> getDashboard(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getDashboard(me.getId())));
	}

	@GetMapping("/periods")
	public ResponseEntity<ApiResponse<List<PeriodResponse>>> getPeriods(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getPeriods(me.getId())));
	}

	@GetMapping("/grades")
	public ResponseEntity<ApiResponse<DatasetResponse<GradeResponse>>> getGrades(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(required = false) Integer year,
			@RequestParam(required = false) Integer term
	) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getGrades(me.getId(), year, term)));
	}

	@GetMapping("/absences")
	public ResponseEntity<ApiResponse<DatasetResponse<AbsenceResponse>>> getAbsences(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(required = false) Integer year,
			@RequestParam(required = false) Integer term
	) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getAbsences(me.getId(), year, term)));
	}

	@GetMapping("/absence-limits")
	public ResponseEntity<ApiResponse<AbsenceLimitResponse>> getAbsenceLimits(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getAbsenceLimits(me.getId())));
	}

	@GetMapping("/course")
	public ResponseEntity<ApiResponse<CourseDetailResponse>> getCourseDetail(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam String lesson,
			@RequestParam(required = false) Integer year,
			@RequestParam(required = false) Integer term
	) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getCourseDetail(me.getId(), lesson, year, term)));
	}

	@GetMapping("/schedule")
	public ResponseEntity<ApiResponse<DatasetResponse<ScheduleEntryResponse>>> getSchedule(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getSchedule(me.getId())));
	}

	@GetMapping("/transcript")
	public ResponseEntity<ApiResponse<DatasetResponse<TranscriptRecordResponse>>> getTranscript(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getTranscript(me.getId())));
	}

	@GetMapping("/curriculum")
	public ResponseEntity<ApiResponse<DatasetResponse<CurriculumCourseResponse>>> getCurriculum(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getCurriculum(me.getId())));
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

	@GetMapping("/sdu")
	public ResponseEntity<ApiResponse<SduStatusResponse>> getSduStatus(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getSduStatus(me.getId())));
	}

	@PostMapping("/sdu/sync")
	public ResponseEntity<ApiResponse<SduSyncService.SyncResult>> sync(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(sduSyncService.syncOnDemand(me.getId())));
	}

	@PostMapping("/sdu/disconnect")
	public ResponseEntity<ApiResponse<SduStatusResponse>> disconnect(@AuthenticationPrincipal CustomUserDetails me) {
		sduAuthService.disconnect(me.getId());
		return ResponseEntity.ok(ApiResponse.success(studentDataService.getSduStatus(me.getId())));
	}

	/** Deletes the student's account and all their data (US4); the tokens they hold stop working. */
	@DeleteMapping("/account")
	public ResponseEntity<Void> deleteAccount(@AuthenticationPrincipal CustomUserDetails me) {
		studentDataDeletionService.deleteAccount(me.getId());
		return ResponseEntity.noContent().build();
	}

}
