package com.pm.course.backend.controller;

import com.pm.course.backend.dto.request.CreateAssignmentRequest;
import com.pm.course.backend.dto.request.MarkAttendanceRequest;
import com.pm.course.backend.dto.request.SubmitGradesRequest;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.service.TeacherService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/teacher")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('TEACHER', 'ADMIN')")
public class TeacherController {

	private final TeacherService teacherService;

	@GetMapping("/offerings")
	public ResponseEntity<ApiResponse<List<TeacherOfferingSummaryResponse>>> getOfferings(Authentication authentication) {
		List<TeacherOfferingSummaryResponse> offerings = teacherService.getTeacherOfferings(authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(offerings));
	}

	@GetMapping("/offerings/{offeringId}")
	public ResponseEntity<ApiResponse<TeacherOfferingDetailResponse>> getOfferingDetail(
			@PathVariable UUID offeringId,
			Authentication authentication
	) {
		TeacherOfferingDetailResponse detail = teacherService.getOfferingDetail(offeringId, authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(detail));
	}

	@PostMapping("/offerings/{offeringId}/assignments")
	public ResponseEntity<ApiResponse<TeacherAssignmentResponse>> createAssignment(
			@PathVariable UUID offeringId,
			@Valid @RequestBody CreateAssignmentRequest request,
			Authentication authentication
	) {
		TeacherAssignmentResponse created = teacherService.createAssignment(offeringId, request, authentication.getName());
		return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(created));
	}

	@GetMapping("/offerings/{offeringId}/gradebook")
	public ResponseEntity<ApiResponse<TeacherGradebookResponse>> getGradebook(
			@PathVariable UUID offeringId,
			Authentication authentication
	) {
		TeacherGradebookResponse gradebook = teacherService.getGradebook(offeringId, authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(gradebook));
	}

	@PostMapping("/offerings/{offeringId}/grades")
	public ResponseEntity<ApiResponse<Map<String, String>>> submitGrades(
			@PathVariable UUID offeringId,
			@Valid @RequestBody SubmitGradesRequest request,
			Authentication authentication
	) {
		teacherService.submitGrades(offeringId, request, authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(Map.of("message", "Grades updated successfully")));
	}

	@PostMapping("/offerings/{offeringId}/attendance")
	public ResponseEntity<ApiResponse<Map<String, String>>> markAttendance(
			@PathVariable UUID offeringId,
			@Valid @RequestBody MarkAttendanceRequest request,
			Authentication authentication
	) {
		teacherService.markAttendance(offeringId, request, authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(Map.of("message", "Attendance saved successfully")));
	}

	@GetMapping("/offerings/{offeringId}/students/{studentId}")
	public ResponseEntity<ApiResponse<StudentPerformanceDetailResponse>> getStudentPerformanceDetail(
			@PathVariable UUID offeringId,
			@PathVariable UUID studentId,
			Authentication authentication
	) {
		StudentPerformanceDetailResponse detail = teacherService.getStudentPerformanceDetail(offeringId, studentId, authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(detail));
	}

}
