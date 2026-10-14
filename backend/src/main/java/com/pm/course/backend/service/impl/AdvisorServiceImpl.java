package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.response.AdvisorStudentResponse;
import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.repository.SduConnectionRepository;
import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.AdvisorService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorServiceImpl implements AdvisorService {

	private final StudentProfileRepository studentProfileRepository;
	private final SduConnectionRepository sduConnectionRepository;

	@Override
	public List<AdvisorStudentResponse> getAdvisees(UUID advisorId) {
		List<StudentProfile> profiles = studentProfileRepository.findByAdvisorIdOrderByCurrentRiskScoreDesc(advisorId);
		Map<UUID, SduConnection> connections = sduConnectionRepository
				.findAllById(profiles.stream().map(StudentProfile::getUserId).toList()).stream()
				.collect(Collectors.toMap(SduConnection::getUserId, Function.identity()));

		return profiles.stream().map(p -> {
			SduConnection connection = connections.get(p.getUserId());
			return new AdvisorStudentResponse(
					p.getUserId(),
					p.getUser().getFullName(),
					p.getUser().getSduStudentId(),
					p.getProgram(),
					p.getTotalCredits() != null ? p.getCumulativeGpa() : null,
					p.getCurrentRiskScore(),
					p.getRiskLevel(),
					connection != null ? connection.getStatus() : null,
					connection != null ? connection.getLastSyncAt() : null
			);
		}).toList();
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
