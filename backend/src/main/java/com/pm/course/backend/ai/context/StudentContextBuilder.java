package com.pm.course.backend.ai.context;

import com.pm.course.backend.ai.context.StudentContext.Audience;
import com.pm.course.backend.dto.response.RiskPointResponse;
import com.pm.course.backend.dto.response.SduStatusResponse;
import com.pm.course.backend.dto.response.StudentDashboardResponse;
import com.pm.course.backend.dto.response.StudentSummaryResponse;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.Intervention;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.repository.InterventionRepository;
import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.RiskService;
import com.pm.course.backend.service.StudentDataService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/**
 * Builds a {@link StudentContext} from the data already in our database, through the same services the pages use,
 * so the model sees the same numbers and the same risk explanation as the student and the advisor. No SDU calls.
 * <p>
 * It does not check who asks: callers check access first (the student themselves, or an advisor through
 * {@code AdvisorService.checkAdvisee}).
 */
@Service
@RequiredArgsConstructor
public class StudentContextBuilder {

	static final ZoneId ZONE = ZoneId.of("Asia/Almaty");
	private static final int TREND_POINTS = 10;
	private static final int ALERTS = 5;
	private static final int NOTES = 10;

	private final StudentDataService studentDataService;
	private final StudentProfileRepository studentProfileRepository;
	private final RiskService riskService;
	private final InterventionRepository interventionRepository;
	private final Clock clock = Clock.system(ZONE);

	@Transactional(readOnly = true)
	public StudentContext build(UUID studentId, Audience audience) {
		StudentProfile profile = studentProfileRepository.findByUserId(studentId)
				.orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
		StudentDashboardResponse dashboard = studentDataService.getDashboard(studentId);
		StudentSummaryResponse student = dashboard.student();
		SduStatusResponse sdu = dashboard.sdu();
		List<RiskPointResponse> history = dashboard.riskHistory();

		return new StudentContext(
				audience,
				LocalDate.now(clock),
				audience == Audience.STUDENT ? firstName(student.fullName(), student.sduStudentId()) : null,
				profile.getProgram(),
				profile.getFaculty(),
				profile.getStudyYear(),
				profile.getGrantType(),
				new StudentContext.Freshness(sdu.connected(), sdu.lastSuccessAt(), sdu.failedDatasets(), sdu.riskUpToDate()),
				new StudentContext.Risk(student.riskScore(), student.riskLevel(), student.riskComputedAt(), dashboard.riskDrivers(),
						history.subList(Math.max(0, history.size() - TREND_POINTS), history.size())),
				riskService.loadConfig(),
				dashboard.currentPeriod(),
				dashboard.courses(),
				new StudentContext.Record(student.cumulativeGpa(), student.totalCredits(), student.totalEcts()),
				studentDataService.getTranscript(studentId).items(),
				studentDataService.getCurriculum(studentId).items(),
				studentDataService.getSchedule(studentId).items(),
				studentDataService.getAlerts(studentId).stream()
						.limit(ALERTS)
						.map(a -> new StudentContext.Alert(a.title(), a.createdAt(), a.isRead()))
						.toList(),
				audience == Audience.ADVISOR ? notes(studentId) : List.of());
	}

	/** The newest intervention notes; advisors' private notes never reach the student's own context (§1.5). */
	private List<StudentContext.Note> notes(UUID studentId) {
		return interventionRepository.findByStudentId(studentId, PageRequest.of(0, NOTES, Sort.by(Sort.Direction.DESC, "createdAt")))
				.map(i -> new StudentContext.Note(i.getNote(), i.getCreatedAt(), i.getStatus() == Intervention.Status.OPEN, i.getOutcome()))
				.getContent();
	}

	/**
	 * The first word of the full name, unless SDU sent no name and the account fell back to the SDU student id (B14).
	 */
	static String firstName(String fullName, String sduStudentId) {
		if (fullName == null || fullName.isBlank()) {
			return null;
		}
		String trimmed = fullName.trim();
		if (trimmed.equals(sduStudentId) || trimmed.chars().anyMatch(Character::isDigit)) {
			return null;
		}
		String first = trimmed.split("\\s+")[0];
		// It becomes part of the instructions, so only what a name is made of
		return first.matches("[\\p{L}\\p{M}'’-]{1,40}") ? first : null;
	}

}
