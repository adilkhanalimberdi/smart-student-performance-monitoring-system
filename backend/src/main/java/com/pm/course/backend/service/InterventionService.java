package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.InterventionResponse;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.Intervention;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.repository.InterventionRepository;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.util.PageRequests;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The advisor's intervention log (US19). Only the advisor currently assigned to the student may read or write a
 * student's log; the Follow-ups list shows the open ones the advisor wrote.
 */
@Service
@RequiredArgsConstructor
public class InterventionService {

	// Open first (OPEN sorts before RESOLVED), newest first within each
	private static final Sort STUDENT_ORDER = Sort.by(Sort.Order.asc("status"), Sort.Order.desc("createdAt"));

	private final InterventionRepository interventions;
	private final UserRepository users;
	private final AdvisorService advisorService;
	private final Clock clock = Clock.systemUTC();

	@Transactional(readOnly = true)
	public Page<InterventionResponse> listForStudent(UUID advisorId, UUID studentId, int page, int size) {
		advisorService.checkAdvisee(advisorId, studentId);
		return withNames(interventions.findByStudentId(studentId, PageRequests.of(page, size, STUDENT_ORDER, "id")));
	}

	/** The advisor's open interventions across all students, oldest first, so the longest waiting are on top. */
	@Transactional(readOnly = true)
	public Page<InterventionResponse> listOpen(UUID advisorId, int page, int size) {
		return withNames(interventions.findByAdvisorIdAndStatus(advisorId, Intervention.Status.OPEN,
				PageRequests.of(page, size, Sort.by(Sort.Direction.ASC, "createdAt"), "id")));
	}

	@Transactional
	public InterventionResponse create(UUID advisorId, UUID studentId, String note) {
		advisorService.checkAdvisee(advisorId, studentId);
		Intervention saved = interventions.save(Intervention.builder()
				.studentId(studentId).advisorId(advisorId).note(note.strip()).status(Intervention.Status.OPEN).build());
		return withNames(List.of(saved)).getFirst();
	}

	/**
	 * Closes an open intervention with its outcome.
	 *
	 * @throws IllegalStateException it is already resolved (409)
	 */
	@Transactional
	public InterventionResponse resolve(UUID advisorId, UUID interventionId, String outcome) {
		Intervention intervention = interventions.findById(interventionId)
				.orElseThrow(() -> new ResourceNotFoundException("Intervention not found"));
		advisorService.checkAdvisee(advisorId, intervention.getStudentId());
		if (intervention.getStatus() == Intervention.Status.RESOLVED) {
			throw new IllegalStateException("This intervention is already resolved");
		}
		intervention.setStatus(Intervention.Status.RESOLVED);
		intervention.setOutcome(outcome.strip());
		intervention.setResolvedAt(clock.instant());
		return withNames(List.of(interventions.save(intervention))).getFirst();
	}

	private Page<InterventionResponse> withNames(Page<Intervention> page) {
		return new PageImpl<>(withNames(page.getContent()), page.getPageable(), page.getTotalElements());
	}

	/** Student and advisor names for a page in one query. */
	private List<InterventionResponse> withNames(List<Intervention> list) {
		Set<UUID> ids = new HashSet<>();
		list.forEach(intervention -> {
			ids.add(intervention.getStudentId());
			ids.add(intervention.getAdvisorId());
		});
		Map<UUID, String> names = users.findAllById(ids).stream()
				.collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));
		return list.stream()
				.map(intervention -> InterventionResponse.from(intervention, names.get(intervention.getStudentId()),
						names.get(intervention.getAdvisorId())))
				.toList();
	}

}
