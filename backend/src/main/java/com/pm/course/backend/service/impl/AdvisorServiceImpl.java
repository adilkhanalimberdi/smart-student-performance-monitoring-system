package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.AdviseeFilter;
import com.pm.course.backend.dto.response.AdvisorStudentResponse;
import com.pm.course.backend.dto.response.RiskDriverResponse;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.service.RiskService;
import com.pm.course.backend.util.PageRequests;
import com.pm.course.backend.util.RiskEvaluator;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorServiceImpl implements AdvisorService {

	private final StudentProfileRepository studentProfileRepository;
	private final SduConnectionRepository sduConnectionRepository;
	private final SduSyncDatasetRepository sduSyncDatasetRepository;
	private final StudentGradeRepository studentGradeRepository;
	private final StudentAttendanceRepository studentAttendanceRepository;
	private final RiskScoreSnapshotRepository riskScoreSnapshotRepository;
	private final InterventionRepository interventionRepository;
	private final RiskService riskService;
	private final Clock clock = Clock.systemUTC();

	@Override
	public Page<AdvisorStudentResponse> getAdvisees(UUID advisorId, AdviseeFilter filter) {
		Sort order = "name".equals(filter.sort())
				? Sort.by("user.fullName")
				: Sort.by(Sort.Direction.DESC, "currentRiskScore");
		Specification<StudentProfile> spec = PageRequests.allOf(
				StudentProfileSpecifications.fetchUserAndAdvisor(),
				StudentProfileSpecifications.advisedBy(advisorId),
				StudentProfileSpecifications.matches(filter.search()),
				StudentProfileSpecifications.atLevel(filter.level()),
				filter.isDataStale() ? StudentProfileSpecifications.withStaleData(clock.instant()) : null);
		Page<StudentProfile> page = studentProfileRepository.findAll(spec,
				PageRequests.of(filter.page(), filter.size(), order, "userId"));
		return toRoster(page);
	}

	/** Everything a row shows, read for the whole page in a few queries instead of per student. */
	private Page<AdvisorStudentResponse> toRoster(Page<StudentProfile> page) {
		List<UUID> ids = page.getContent().stream().map(StudentProfile::getUserId).toList();
		if (ids.isEmpty()) {
			return new PageImpl<>(List.of(), page.getPageable(), page.getTotalElements());
		}
		Map<UUID, SduConnection> connections = sduConnectionRepository.findAllById(ids).stream()
				.collect(Collectors.toMap(SduConnection::getUserId, Function.identity()));
		Set<UUID> withFailedData = sduSyncDatasetRepository.findByIdStudentIdIn(ids).stream()
				.filter(dataset -> dataset.getErrorCode() != null)
				.map(dataset -> dataset.getId().getStudentId())
				.collect(Collectors.toSet());
		Map<UUID, List<StudentGrade>> grades = studentGradeRepository.findByStudentIdInOrderByYearDescTermDescLessonAsc(ids).stream()
				.collect(Collectors.groupingBy(StudentGrade::getStudentId));
		Map<UUID, List<StudentAttendance>> absences = studentAttendanceRepository.findByStudentIdInOrderByYearDescTermDescLessonAsc(ids).stream()
				.collect(Collectors.groupingBy(StudentAttendance::getStudentId));
		Map<UUID, List<RiskScoreSnapshot>> snapshots = riskScoreSnapshotRepository.findLatestTwoByUserIdIn(ids).stream()
				.collect(Collectors.groupingBy(RiskScoreSnapshot::getUserId));
		Map<UUID, Long> openInterventions = interventionRepository.countOpenByStudentIdIn(ids).stream()
				.collect(Collectors.toMap(row -> (UUID) row[0], row -> (Long) row[1]));
		RiskEvaluator.Config config = riskService.loadConfig();
		Instant now = clock.instant();

		return page.map(p -> {
			UUID id = p.getUserId();
			SduConnection connection = connections.get(id);
			boolean stale = connection == null || !connection.isUsable(now) || withFailedData.contains(id);
			List<RiskDriverResponse> drivers = p.getRiskComputedAt() == null ? List.of()
					: StudentDataServiceImpl.riskDrivers(RiskServiceImpl.basis(
							grades.getOrDefault(id, List.of()), absences.getOrDefault(id, List.of()), p.getCumulativeGpa()), config);
			return new AdvisorStudentResponse(
					id,
					p.getUser().getFullName(),
					p.getUser().getSduStudentId(),
					p.getProgram(),
					p.getTotalCredits() != null ? p.getCumulativeGpa() : null,
					p.getCurrentRiskScore(),
					p.getRiskLevel(),
					p.getRiskComputedAt(),
					drivers.isEmpty() ? null : mainFactor(drivers.getFirst()),
					trend(snapshots.getOrDefault(id, List.of())),
					connection != null ? connection.getStatus() : null,
					connection != null ? connection.getLastSyncAt() : null,
					connection != null ? connection.getLastSuccessAt() : null,
					stale,
					openInterventions.getOrDefault(id, 0L));
		});
	}

	private static AdvisorStudentResponse.MainFactor mainFactor(RiskDriverResponse driver) {
		boolean gpa = RiskEvaluator.GPA.equals(driver.metric());
		return new AdvisorStudentResponse.MainFactor(driver.metric(), driver.points(), driver.course(),
				gpa ? driver.value() : driver.courseValue());
	}

	/** Direction of the newest score change; snapshots are stored only when the score changes. */
	static String trend(List<RiskScoreSnapshot> newestTwo) {
		if (newestTwo.size() < 2) {
			return null;
		}
		List<RiskScoreSnapshot> ordered = newestTwo.stream()
				.sorted(Comparator.comparing(RiskScoreSnapshot::getComputedAt).reversed()).toList();
		int comparison = ordered.get(0).getScore().compareTo(ordered.get(1).getScore());
		return comparison > 0 ? "RISING" : comparison < 0 ? "FALLING" : "FLAT";
	}

	@Override
	public void checkAdvisee(UUID advisorId, UUID studentId) {
		boolean assigned = studentProfileRepository.findById(studentId)
				.map(p -> p.getAdvisor() != null && p.getAdvisor().getId().equals(advisorId))
				.orElse(false);
		if (!assigned) {
			throw new AccessDeniedException("This student is not assigned to you");
		}
	}

}
