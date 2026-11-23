package com.pm.course.backend.controller;

import com.pm.course.backend.dto.request.AdminAssignAdvisorRequest;
import com.pm.course.backend.dto.request.AdminCreateUserRequest;
import com.pm.course.backend.dto.request.AdminUpdateUserRequest;
import com.pm.course.backend.dto.request.AdminRiskConfigRequest;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.AdminService;
import com.pm.course.backend.service.impl.RiskRecalculator;
import jakarta.validation.Valid;
import com.pm.course.backend.dto.request.AdminStudentFilter;
import com.pm.course.backend.dto.request.AdminUserFilter;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.data.web.PagedModel;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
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

	/** One page of accounts: {@code search} username, name or email, {@code role}, {@code isActive}. */
	@GetMapping("/users")
	public ResponseEntity<ApiResponse<PagedModel<AdminUserResponse>>> getUsers(
			@RequestParam(required = false) String search,
			@RequestParam(required = false) UserRole role,
			@RequestParam(required = false) Boolean isActive,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		AdminUserFilter filter = new AdminUserFilter(search, role, isActive, page, size);
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(adminService.getUsers(filter))));
	}

	@PostMapping("/users")
	public ResponseEntity<ApiResponse<AdminUserResponse>> createUser(
			@Valid @RequestBody AdminCreateUserRequest request
	) {
		AdminUserResponse created = adminService.createUser(request);
		return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(created));
	}

	/** Edits a staff account's full name and email (US3). */
	@PatchMapping("/users/{userId}")
	public ResponseEntity<ApiResponse<AdminUserResponse>> updateUser(
			@PathVariable UUID userId,
			@Valid @RequestBody AdminUpdateUserRequest request
	) {
		return ResponseEntity.ok(ApiResponse.success(adminService.updateUser(userId, request)));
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

	/**
	 * One page of students: {@code search} name, SDU id or program, {@code advisorId}, {@code hasAdvisor},
	 * {@code sduStatus} (a connection status, or NONE for never connected), {@code isExpiringSoon},
	 * {@code hasFailedSync}, {@code sort} risk or name.
	 */
	@GetMapping("/students")
	public ResponseEntity<ApiResponse<PagedModel<AdminStudentResponse>>> getStudents(
			@RequestParam(required = false) String search,
			@RequestParam(required = false) UUID advisorId,
			@RequestParam(required = false) Boolean hasAdvisor,
			@RequestParam(required = false) String sduStatus,
			@RequestParam(defaultValue = "false") boolean isExpiringSoon,
			@RequestParam(defaultValue = "false") boolean hasFailedSync,
			@RequestParam(defaultValue = "risk") String sort,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		boolean isNeverConnected = "NONE".equalsIgnoreCase(sduStatus);
		SduConnectionStatus status = sduStatus == null || sduStatus.isBlank() || isNeverConnected
				? null : parseSduStatus(sduStatus);
		AdminStudentFilter filter = new AdminStudentFilter(search, advisorId, hasAdvisor, status,
				isNeverConnected, isExpiringSoon, hasFailedSync, sort, page, size);
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(adminService.getStudents(filter))));
	}

	/** An unknown status answers 400 with the parameter's name, not the enum's class name. */
	private static SduConnectionStatus parseSduStatus(String sduStatus) {
		try {
			return SduConnectionStatus.valueOf(sduStatus.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException("Invalid value for sduStatus");
		}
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
