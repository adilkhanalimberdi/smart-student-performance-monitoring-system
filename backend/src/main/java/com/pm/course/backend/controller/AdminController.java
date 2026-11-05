package com.pm.course.backend.controller;

import com.pm.course.backend.dto.request.AdminAssignAdvisorRequest;
import com.pm.course.backend.dto.request.AdminCreateUserRequest;
import com.pm.course.backend.dto.request.AdminRiskConfigRequest;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.AdminService;
import com.pm.course.backend.service.impl.RiskRecalculator;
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
	private final RiskRecalculator riskRecalculator;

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

	@PostMapping("/users/{userId}/reset-password")
	public ResponseEntity<ApiResponse<AdminPasswordResetResponse>> resetPassword(@PathVariable UUID userId) {
		return ResponseEntity.ok(ApiResponse.success(adminService.resetPassword(userId)));
	}

	@GetMapping("/students")
	public ResponseEntity<ApiResponse<List<AdminStudentResponse>>> getStudents() {
		return ResponseEntity.ok(ApiResponse.success(adminService.getStudents()));
	}

	@PatchMapping("/students/{studentId}/advisor")
	public ResponseEntity<ApiResponse<AdminStudentResponse>> assignAdvisor(
			@PathVariable UUID studentId,
			@RequestBody AdminAssignAdvisorRequest request
	) {
		return ResponseEntity.ok(ApiResponse.success(adminService.assignAdvisor(studentId, request)));
	}

	@GetMapping("/students/{studentId}/sdu")
	public ResponseEntity<ApiResponse<SduStatusResponse>> getStudentSdu(@PathVariable UUID studentId) {
		return ResponseEntity.ok(ApiResponse.success(adminService.getStudentSdu(studentId)));
	}

	@PostMapping("/students/{studentId}/sync")
	public ResponseEntity<ApiResponse<Map<String, String>>> syncStudent(@PathVariable UUID studentId) {
		adminService.requestStudentSync(studentId);
		return ResponseEntity.status(HttpStatus.ACCEPTED)
				.body(ApiResponse.success(Map.of("message", "Sync started")));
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
		// After the settings are committed, so every student is scored with the new formula right away
		int recalculated = riskRecalculator.recalculateAfterConfigChange();
		return ResponseEntity.ok(ApiResponse.success(updated.withRecalculatedStudents(recalculated)));
	}

}
