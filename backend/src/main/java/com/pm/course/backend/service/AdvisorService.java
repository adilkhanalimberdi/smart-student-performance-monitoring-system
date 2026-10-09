package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.AdvisorStudentResponse;

import java.util.List;
import java.util.UUID;

public interface AdvisorService {

	List<AdvisorStudentResponse> getAdvisees(UUID advisorId);

	/**
	 * Throws {@link org.springframework.security.access.AccessDeniedException} unless the student is assigned to the advisor.
	 */
	void checkAdvisee(UUID advisorId, UUID studentId);

}
