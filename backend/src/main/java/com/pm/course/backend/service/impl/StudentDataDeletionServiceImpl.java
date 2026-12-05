package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.AcademicAlertRepository;
import com.pm.course.backend.repository.AiConsentRepository;
import com.pm.course.backend.repository.AiConversationRepository;
import com.pm.course.backend.repository.AiDailyUsageRepository;
import com.pm.course.backend.repository.AiInsightRepository;
import com.pm.course.backend.repository.InterventionRepository;
import com.pm.course.backend.repository.RefreshTokenRepository;
import com.pm.course.backend.repository.RiskScoreSnapshotRepository;
import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.service.SduAuthService;
import com.pm.course.backend.service.SduSyncService;
import com.pm.course.backend.service.StudentDataDeletionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class StudentDataDeletionServiceImpl implements StudentDataDeletionService {

	private final TransactionTemplate transactionTemplate;
	private final SduAuthService sduAuthService;
	private final SduSyncService sduSyncService;
	private final UserRepository userRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final RiskScoreSnapshotRepository riskScoreSnapshotRepository;
	private final AcademicAlertRepository academicAlertRepository;
	private final InterventionRepository interventionRepository;
	private final AiInsightRepository aiInsightRepository;
	private final AiConversationRepository aiConversationRepository;
	private final AiDailyUsageRepository aiDailyUsageRepository;
	private final AiConsentRepository aiConsentRepository;

	@Override
	public void deleteAccount(UUID studentId) {
		User student = userRepository.findById(studentId)
				.orElseThrow(() -> new ResourceNotFoundException("Student not found."));
		if (student.getRole() != UserRole.STUDENT) {
			throw new IllegalStateException("Only a student account can be deleted here.");
		}
		// Every reviewer signs in to the shared demo account, which has no SDU ID; one of them must not empty it for all
		if (student.getSduStudentId() == null) {
			throw new IllegalStateException("The demo account is shared and cannot be deleted.");
		}
		sduSyncService.runWithoutSync(studentId, () -> {
			// Revoked at SDU before anything local goes, outside the transaction: it is a network call
			sduAuthService.disconnect(studentId);
			transactionTemplate.executeWithoutResult(status -> deleteRows(studentId));
		});
		log.info("Student {} deleted their account and data", studentId);
	}

	private void deleteRows(UUID studentId) {
		refreshTokenRepository.deleteAllByUserId(studentId);
		riskScoreSnapshotRepository.deleteAllByUserId(studentId);
		academicAlertRepository.deleteAllAboutStudent(studentId);
		interventionRepository.deleteAllByStudentId(studentId);
		aiInsightRepository.deleteAllByStudentId(studentId);
		aiConversationRepository.deleteAllAboutStudent(studentId);
		aiDailyUsageRepository.deleteAllByUserId(studentId);
		aiConsentRepository.deleteById(studentId);
		studentProfileRepository.deleteById(studentId);
		// The SDU connection, login codes, sync state and synced grades, absences, schedule, study plan and transcript
		// reference the user with ON DELETE CASCADE (V4, V7) and go with this row
		userRepository.deleteById(studentId);
	}

}
