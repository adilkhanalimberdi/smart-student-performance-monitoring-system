package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.SduConnection;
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
import com.pm.course.backend.repository.SduConnectionRepository;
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
	private final SduConnectionRepository sduConnectionRepository;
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
		String accessTokenEnc = sduSyncService.runWithoutSync(studentId,
				() -> transactionTemplate.execute(status -> deleteRows(studentId)));
		log.info("Student {} deleted their account and data", studentId);
		// After the commit and off the request: SDU may be slow, and a failed deletion must not leave SDU disconnected
		if (accessTokenEnc != null) {
			sduAuthService.revokeInBackground(accessTokenEnc);
		}
	}

	/** Deletes every row about the student in one transaction and returns their SDU token (encrypted), if any. */
	private String deleteRows(UUID studentId) {
		// Locked first: a background insert about the student (an assistant answer, an insight) waits for this
		// transaction and then fails on the missing user, instead of slipping in between the deletes below
		userRepository.findForUpdateById(studentId).orElseThrow(() -> new ResourceNotFoundException("Student not found."));
		SduConnection connection = sduConnectionRepository.findById(studentId).orElse(null);
		String accessTokenEnc = connection != null ? connection.getAccessTokenEnc() : null;
		if (connection != null) {
			// Deleted here, not by the cascade: once loaded, it must not point at a removed user at the flush
			sduConnectionRepository.delete(connection);
		}
		refreshTokenRepository.deleteAllByUserId(studentId);
		riskScoreSnapshotRepository.deleteAllByUserId(studentId);
		academicAlertRepository.deleteAllAboutStudent(studentId);
		interventionRepository.deleteAllByStudentId(studentId);
		aiInsightRepository.deleteAllByStudentId(studentId);
		aiConversationRepository.deleteAllAboutStudent(studentId);
		aiDailyUsageRepository.deleteAllByUserId(studentId);
		aiConsentRepository.deleteById(studentId);
		studentProfileRepository.deleteById(studentId);
		// The SDU login codes, sync state and synced grades, absences, schedule, study plan and transcript, and the
		// Telegram chat reference the user with ON DELETE CASCADE (V4, V7, V14) and go with this row
		userRepository.deleteById(studentId);
		return accessTokenEnc;
	}

}
