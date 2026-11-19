package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.impl.RiskServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RiskServiceTest {
    @Mock StudentProfileRepository profiles;
    @Mock StudentGradeRepository grades;
    @Mock StudentAttendanceRepository attendance;
    @Mock TranscriptRecordRepository transcripts;
    @Mock RiskThresholdRepository thresholds;
    @Mock RiskScoreSnapshotRepository snapshots;
    @Mock AcademicAlertRepository alerts;
    @Mock org.springframework.context.ApplicationEventPublisher events;
    @InjectMocks RiskServiceImpl service;
    final UUID id = UUID.randomUUID();
    StudentProfile profile;

    @BeforeEach void setup() {
        profile = StudentProfile.builder().userId(id).user(User.builder().fullName("Student").build())
                .riskLevel(RiskLevel.LOW).currentRiskScore(BigDecimal.ZERO).build();
        when(profiles.findForRiskUpdateByUserId(id)).thenReturn(Optional.of(profile));
        when(profiles.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    @Test void firstCalculationRecordsBaseline() {
        service.recalculate(id);
        verify(snapshots).save(any());
        verifyNoInteractions(alerts);
    }

    @Test void unchangedScoreIncludingDifferentDecimalScaleDoesNotRecordSnapshot() {
        when(snapshots.findFirstByUserIdOrderByComputedAtDesc(id)).thenReturn(Optional.of(
                RiskScoreSnapshot.builder().score(new BigDecimal("0.000")).level(RiskLevel.LOW).build()));
        service.recalculate(id);
        service.recalculate(id);
        verify(snapshots, never()).save(any());
        verifyNoInteractions(alerts);
    }

    @Test void scoreChangeWithinSameLevelRecordsSnapshotWithoutAlert() {
        when(snapshots.findFirstByUserIdOrderByComputedAtDesc(id)).thenReturn(Optional.of(
                RiskScoreSnapshot.builder().score(BigDecimal.TEN).level(RiskLevel.LOW).build()));
        service.recalculate(id);
        verify(snapshots).save(any());
        verifyNoInteractions(alerts);
    }

    @Test void worseningCreatesStudentAndAdvisorAlertsOnce() {
        profile.setAdvisor(User.builder().id(UUID.randomUUID()).build());
        when(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(id)).thenReturn(List.of(
                StudentGrade.builder().year(2026).term(1).grade(new BigDecimal("40")).build()));
        service.recalculate(id);
        when(snapshots.findFirstByUserIdOrderByComputedAtDesc(id)).thenReturn(Optional.of(
                RiskScoreSnapshot.builder().score(new BigDecimal("100")).level(RiskLevel.HIGH).build()));
        service.recalculate(id);
        verify(snapshots, times(1)).save(any());
        verify(alerts, times(2)).save(any());
    }

    @Test void everyRecalculationRecordsWhenItRanEvenWithoutAScoreChange() {
        Instant earlier = Instant.parse("2026-11-01T00:00:00Z");
        profile.setRiskComputedAt(earlier);
        when(snapshots.findFirstByUserIdOrderByComputedAtDesc(id)).thenReturn(Optional.of(
                RiskScoreSnapshot.builder().score(BigDecimal.ZERO).level(RiskLevel.LOW).computedAt(earlier).build()));
        Instant before = Instant.now();

        service.recalculate(id);

        verify(snapshots, never()).save(any());
        assertThat(profile.getRiskComputedAt()).isAfterOrEqualTo(before);
    }

    @Test void riskAlertTextsUseWholeScoresAndLowerCaseLevels() {
        profile.setAdvisor(User.builder().id(UUID.randomUUID()).build());
        profile.getUser().setFullName("Aruzhan");
        when(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(id)).thenReturn(List.of(
                StudentGrade.builder().year(2026).term(1).grade(new BigDecimal("40")).build()));

        service.recalculate(id);

        ArgumentCaptor<AcademicAlert> saved = ArgumentCaptor.forClass(AcademicAlert.class);
        verify(alerts, times(2)).save(saved.capture());
        AcademicAlert student = saved.getAllValues().get(0);
        AcademicAlert advisor = saved.getAllValues().get(1);
        assertThat(student.getTitle()).isEqualTo("Your academic risk is now high");
        assertThat(student.getMessage()).startsWith("Your risk score rose to 100 out of 100 (risk was low). ");
        assertThat(advisor.getTitle()).isEqualTo("Aruzhan moved to high risk");
        assertThat(advisor.getMessage()).isEqualTo("Aruzhan's risk score rose to 100 out of 100 (risk was low).");
    }

    @Test void levelChangeInASyncPublishesTheEventForTheInsight() {
        when(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(id)).thenReturn(List.of(
                StudentGrade.builder().year(2026).term(1).grade(new BigDecimal("40")).build()));

        service.recalculate(id);

        verify(events).publishEvent(new com.pm.course.backend.service.event.RiskLevelChangedEvent(
                id, RiskLevel.LOW, RiskLevel.HIGH, profile.getCurrentRiskScore()));
    }

    @Test void sameLevelOrAFormulaChangePublishesNoEvent() {
        service.recalculate(id);
        when(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(id)).thenReturn(List.of(
                StudentGrade.builder().year(2026).term(1).grade(new BigDecimal("40")).build()));
        service.recalculate(id, false);

        verifyNoInteractions(events);
    }

    @Test void worseningFromAFormulaChangeRecordsSnapshotWithoutAlerts() {
        profile.setAdvisor(User.builder().id(UUID.randomUUID()).build());
        when(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(id)).thenReturn(List.of(
                StudentGrade.builder().year(2026).term(1).grade(new BigDecimal("40")).build()));
        service.recalculate(id, false);
        verify(snapshots).save(any());
        verifyNoInteractions(alerts);
    }

    @Test void levelChangeAtSameScoreRecordsSnapshot() {
        profile.setRiskLevel(RiskLevel.MEDIUM);
        when(snapshots.findFirstByUserIdOrderByComputedAtDesc(id)).thenReturn(Optional.of(
                RiskScoreSnapshot.builder().score(BigDecimal.ZERO).level(RiskLevel.MEDIUM).build()));
        service.recalculate(id);
        verify(snapshots).save(any());
        verifyNoInteractions(alerts);
    }

    /** Current-term absences; the profile starts unscored so only absence alerts (not "risk rose") can appear. */
    private void absences(String... lessonAndPercent) {
        profile.setRiskLevel(null);
        List<StudentAttendance> rows = new ArrayList<>();
        for (int i = 0; i < lessonAndPercent.length; i += 2) {
            rows.add(StudentAttendance.builder().year(2026).term(1).lesson(lessonAndPercent[i])
                    .absencePercent(new BigDecimal(lessonAndPercent[i + 1])).build());
        }
        when(attendance.findByStudentIdOrderByYearDescTermDescLessonAsc(id)).thenReturn(rows);
    }

    @Test void absencePastWarningCutoff_alertsStudentAndAdvisorOncePerCourseAndTerm() {
        UUID advisorId = UUID.randomUUID();
        profile.setAdvisor(User.builder().id(advisorId).build());
        absences("INF 202", "17", "CSS 216", "5");
        Set<String> sent = new HashSet<>();
        when(alerts.existsByUserIdAndDedupeKey(any(), any())).thenAnswer(i -> sent.contains(i.getArgument(0) + "|" + i.getArgument(1)));
        when(alerts.save(any())).thenAnswer(i -> {
            AcademicAlert a = i.getArgument(0);
            sent.add(a.getUserId() + "|" + a.getDedupeKey());
            return a;
        });

        service.recalculate(id);
        service.recalculate(id);

        org.mockito.ArgumentCaptor<AcademicAlert> saved = org.mockito.ArgumentCaptor.forClass(AcademicAlert.class);
        verify(alerts, times(2)).save(saved.capture());
        assertThat(saved.getAllValues()).extracting(AcademicAlert::getUserId).containsExactlyInAnyOrder(id, advisorId);
        assertThat(saved.getAllValues()).allSatisfy(a -> {
            assertThat(a.getAlertType()).isEqualTo("ABSENCE_LIMIT");
            assertThat(a.getSeverity()).isEqualTo("WARNING");
            assertThat(a.getDedupeKey()).startsWith("ABSENCE_WARN:2026-1:INF 202");
        });
        assertThat(saved.getAllValues().get(0).getMessage()).contains("17%").contains("15%").contains("25%");
    }

    @Test void absencePastCriticalCutoff_sendsTheCriticalAlertOnly() {
        absences("INF 202", "30");
        when(alerts.save(any())).thenAnswer(i -> i.getArgument(0));

        service.recalculate(id);

        org.mockito.ArgumentCaptor<AcademicAlert> saved = org.mockito.ArgumentCaptor.forClass(AcademicAlert.class);
        verify(alerts).save(saved.capture());
        assertThat(saved.getValue().getSeverity()).isEqualTo("CRITICAL");
        assertThat(saved.getValue().getDedupeKey()).isEqualTo("ABSENCE_CRIT:2026-1:INF 202");
    }

    @Test void absencesBelowWarning_orRescoreAfterFormulaChange_sendNoAbsenceAlerts() {
        absences("INF 202", "14.99");
        service.recalculate(id);
        absences("INF 202", "40");
        service.recalculate(id, false);
        verifyNoInteractions(alerts);
    }
}
