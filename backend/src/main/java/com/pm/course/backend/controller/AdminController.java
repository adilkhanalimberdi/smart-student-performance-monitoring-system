package com.pm.course.backend.controller;

import com.pm.course.backend.dto.request.*;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.AdminService;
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
@RequestMapping("/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

	private final AdminService adminService;

	@GetMapping("/overview")
	public ResponseEntity<ApiResponse<AdminOverviewStatsResponse>> getOverviewStats() {
		AdminOverviewStatsResponse stats = adminService.getOverviewStats();
		return ResponseEntity.ok(ApiResponse.success(stats));
	}

	@GetMapping("/users")
	public ResponseEntity<ApiResponse<List<AdminUserResponse>>> getUsers(
			@RequestParam(required = false) UserRole role
	) {
		List<AdminUserResponse> users = adminService.getUsers(role);
		return ResponseEntity.ok(ApiResponse.success(users));
	}

	@PostMapping("/users")
	public ResponseEntity<ApiResponse<AdminUserResponse>> createUser(
			@Valid @RequestBody AdminCreateUserRequest request
	) {
		AdminUserResponse created = adminService.createUser(request);
		return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(created));
	}

	@PatchMapping("/users/{userId}/toggle-status")
	public ResponseEntity<ApiResponse<AdminUserResponse>> toggleUserStatus(
			@PathVariable UUID userId
	) {
		AdminUserResponse updated = adminService.toggleUserStatus(userId);
		return ResponseEntity.ok(ApiResponse.success(updated));
	}

	@GetMapping("/courses")
	public ResponseEntity<ApiResponse<List<AdminCourseResponse>>> getCourses() {
		List<AdminCourseResponse> courses = adminService.getCourses();
		return ResponseEntity.ok(ApiResponse.success(courses));
	}

	@PostMapping("/courses")
	public ResponseEntity<ApiResponse<AdminCourseResponse>> createCourse(
			@Valid @RequestBody AdminCreateCourseRequest request
	) {
		AdminCourseResponse created = adminService.createCourse(request);
		return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(created));
	}

	@DeleteMapping("/courses/{courseId}")
	public ResponseEntity<ApiResponse<Map<String, String>>> deleteCourse(
			@PathVariable UUID courseId
	) {
		adminService.deleteCourse(courseId);
		return ResponseEntity.ok(ApiResponse.success(Map.of("message", "Course deleted successfully")));
	}

	@GetMapping("/offerings")
	public ResponseEntity<ApiResponse<List<AdminOfferingResponse>>> getOfferings() {
		List<AdminOfferingResponse> offerings = adminService.getOfferings();
		return ResponseEntity.ok(ApiResponse.success(offerings));
	}

	@PostMapping("/offerings")
	public ResponseEntity<ApiResponse<AdminOfferingResponse>> createOffering(
			@Valid @RequestBody AdminCreateOfferingRequest request
	) {
		AdminOfferingResponse created = adminService.createOffering(request);
		return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(created));
	}

	@PostMapping("/offerings/{offeringId}/enroll")
	public ResponseEntity<ApiResponse<Map<String, String>>> enrollStudent(
			@PathVariable UUID offeringId,
			@Valid @RequestBody AdminEnrollStudentRequest request
	) {
		adminService.enrollStudent(offeringId, request);
		return ResponseEntity.ok(ApiResponse.success(Map.of("message", "Student enrolled successfully")));
	}

	@GetMapping("/risk-config")
	public ResponseEntity<ApiResponse<AdminRiskConfigResponse>> getRiskConfig() {
		AdminRiskConfigResponse config = adminService.getRiskConfig();
		return ResponseEntity.ok(ApiResponse.success(config));
	}

	@PutMapping("/risk-config")
	public ResponseEntity<ApiResponse<AdminRiskConfigResponse>> updateRiskConfig(
			@Valid @RequestBody AdminRiskConfigRequest request,
			Authentication authentication
	) {
		AdminRiskConfigResponse updated = adminService.updateRiskConfig(request, authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(updated));
	}

}
