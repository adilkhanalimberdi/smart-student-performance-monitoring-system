package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.impl.RiskServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.math.BigDecimal;
import java.util.*;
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
}
