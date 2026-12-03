package com.pm.course.backend.controller;

import com.pm.course.backend.ai.AiProperties;
import com.pm.course.backend.dto.response.AiStatusResponse;
import com.pm.course.backend.dto.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/ai")
public class AiController {

	private final AiProperties aiProperties;

	/** Which AI features to show; any signed-in user may ask. */
	@GetMapping("/status")
	public ResponseEntity<ApiResponse<AiStatusResponse>> getStatus() {
		return ResponseEntity.ok(ApiResponse.success(new AiStatusResponse(
				aiProperties.available(),
				aiProperties.insightsOn(),
				aiProperties.chatOn(),
				aiProperties.available() ? aiProperties.providerCode() : null,
				aiProperties.fallbackProviderCode())));
	}

}
