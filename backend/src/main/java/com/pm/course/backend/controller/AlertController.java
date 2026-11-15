package com.pm.course.backend.controller;

import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.service.AlertService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * Read state of the signed-in user's own alerts; the alert lists stay under /student and /advisor.
 */
@RestController
@RequestMapping("/alerts")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STUDENT', 'ADVISOR')")
public class AlertController {

	private final AlertService alertService;

	@GetMapping("/unread-count")
	public ResponseEntity<ApiResponse<Map<String, Long>>> unreadCount(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(Map.of("count", alertService.unreadCount(me.getId()))));
	}

	@PatchMapping("/{id}/read")
	public ResponseEntity<ApiResponse<Map<String, Boolean>>> markRead(@AuthenticationPrincipal CustomUserDetails me,
																	 @PathVariable UUID id) {
		alertService.markRead(me.getId(), id);
		return ResponseEntity.ok(ApiResponse.success(Map.of("read", true)));
	}

	@PostMapping("/read-all")
	public ResponseEntity<ApiResponse<Map<String, Integer>>> markAllRead(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(Map.of("marked", alertService.markAllRead(me.getId()))));
	}

}
