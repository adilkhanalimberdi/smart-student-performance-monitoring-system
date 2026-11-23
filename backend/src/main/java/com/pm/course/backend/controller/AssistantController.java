package com.pm.course.backend.controller;

import com.pm.course.backend.ai.chat.AssistantService;
import com.pm.course.backend.ai.chat.AssistantService.Viewer;
import com.pm.course.backend.dto.request.AssistantConversationRequest;
import com.pm.course.backend.dto.request.AssistantMessageRequest;
import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.dto.response.AssistantConversationResponse;
import com.pm.course.backend.dto.response.AssistantMessageResponse;
import com.pm.course.backend.model.entity.CustomUserDetails;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.web.PagedModel;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The assistant chat (D7): students about themselves, advisors about an assigned student. Another user's
 * conversation answers 404.
 */
@RestController
@RequestMapping("/assistant")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STUDENT', 'ADVISOR')")
public class AssistantController {

	private final AssistantService assistantService;

	private static Viewer viewer(CustomUserDetails me) {
		boolean isAdvisor = me.getAuthorities().stream().anyMatch(authority -> "ROLE_ADVISOR".equals(authority.getAuthority()));
		return new Viewer(me.getId(), isAdvisor);
	}

	@GetMapping("/consent")
	public ResponseEntity<ApiResponse<Map<String, Boolean>>> getConsent(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(Map.of("isAccepted", assistantService.hasConsent(me.getId()))));
	}

	/** The user read the notice about the AI service (D6). */
	@PostMapping("/consent")
	public ResponseEntity<ApiResponse<Map<String, Boolean>>> consent(@AuthenticationPrincipal CustomUserDetails me) {
		assistantService.consent(me.getId());
		return ResponseEntity.ok(ApiResponse.success(Map.of("isAccepted", true)));
	}

	@GetMapping("/conversations")
	public ResponseEntity<ApiResponse<PagedModel<AssistantConversationResponse>>> getConversations(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(required = false) UUID studentId,
			@RequestParam(defaultValue = "0") int page
	) {
		return ResponseEntity.ok(ApiResponse.success(new PagedModel<>(assistantService.listConversations(viewer(me), studentId, page))));
	}

	@PostMapping("/conversations")
	public ResponseEntity<ApiResponse<AssistantConversationResponse>> createConversation(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestBody(required = false) AssistantConversationRequest request
	) {
		UUID studentId = request != null ? request.studentId() : null;
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(ApiResponse.success(assistantService.createConversation(viewer(me), studentId)));
	}

	/** Clears all of the user's conversations; the daily limit is not reset. */
	@DeleteMapping("/conversations")
	public ResponseEntity<ApiResponse<Map<String, Integer>>> deleteAllConversations(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(Map.of("deleted", assistantService.deleteAllConversations(me.getId()))));
	}

	@DeleteMapping("/conversations/{conversationId}")
	public ResponseEntity<Void> deleteConversation(@AuthenticationPrincipal CustomUserDetails me, @PathVariable UUID conversationId) {
		assistantService.deleteConversation(viewer(me), conversationId);
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/conversations/{conversationId}/messages")
	public ResponseEntity<ApiResponse<List<AssistantMessageResponse>>> getMessages(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID conversationId
	) {
		return ResponseEntity.ok(ApiResponse.success(assistantService.getMessages(viewer(me), conversationId)));
	}

	/** Stores a question; the answer is written in the background and read with GET messages (202, PENDING). */
	@PostMapping("/conversations/{conversationId}/messages")
	public ResponseEntity<ApiResponse<AssistantMessageResponse>> ask(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID conversationId,
			@Valid @RequestBody AssistantMessageRequest request
	) {
		return ResponseEntity.accepted().body(ApiResponse.success(
				assistantService.ask(viewer(me), conversationId, request.content(), request.clientMessageId())));
	}

	@PostMapping("/conversations/{conversationId}/messages/{messageId}/retry")
	public ResponseEntity<ApiResponse<AssistantMessageResponse>> retry(
			@AuthenticationPrincipal CustomUserDetails me,
			@PathVariable UUID conversationId,
			@PathVariable UUID messageId
	) {
		return ResponseEntity.accepted().body(ApiResponse.success(assistantService.retry(viewer(me), conversationId, messageId)));
	}

	/** Starter questions from the student's data, no AI call. */
	@GetMapping("/suggestions")
	public ResponseEntity<ApiResponse<List<String>>> getSuggestions(
			@AuthenticationPrincipal CustomUserDetails me,
			@RequestParam(required = false) UUID studentId
	) {
		return ResponseEntity.ok(ApiResponse.success(assistantService.suggestions(viewer(me), studentId)));
	}

}
