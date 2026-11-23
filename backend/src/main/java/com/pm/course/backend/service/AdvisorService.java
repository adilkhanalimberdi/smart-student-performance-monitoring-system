package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.AdviseeFilter;
import com.pm.course.backend.dto.response.AdvisorStudentResponse;
import org.springframework.data.domain.Page;

import java.util.UUID;

public interface AdvisorService {

	/** One page of the advisor's students, searched, filtered and ordered in the database. */
	Page<AdvisorStudentResponse> getAdvisees(UUID advisorId, AdviseeFilter filter);

	/**
	 * Throws {@link org.springframework.security.access.AccessDeniedException} unless the student is assigned to the advisor.
	 */
	void checkAdvisee(UUID advisorId, UUID studentId);

}
