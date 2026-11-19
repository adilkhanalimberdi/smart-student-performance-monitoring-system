package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.impl.DemoStudentSimulator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;
import java.math.BigDecimal;
import java.util.*;
import java.util.function.Consumer;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DemoStudentSimulatorTest {
    @Mock UserRepository users;
    @Mock StudentProfileRepository profiles;
    @Mock StudentGradeRepository grades;
    @Mock StudentAttendanceRepository attendance;
    @Mock PasswordEncoder encoder;
    @Mock RiskService risks;
    @Mock TransactionTemplate transactions;
    @InjectMocks DemoStudentSimulator simulator;
    User user;

    @BeforeEach void setup() {
        ReflectionTestUtils.setField(simulator, "password", "test-only-password");
        doAnswer(call -> {
            Consumer<TransactionStatus> callback = call.getArgument(0);
            callback.accept(mock(TransactionStatus.class));
            return null;
        }).when(transactions).executeWithoutResult(any());
        user = User.builder().id(UUID.randomUUID()).username("demo.student")
                .email("demo.student@sspms.invalid").role(UserRole.STUDENT).isActive(true).build();
        when(users.findByUsername("demo.student")).thenReturn(Optional.of(user));
    }

    @Test void refusesSduLinkedAccount() {
        user.setSduStudentId("real-student");
        assertThatThrownBy(simulator::tick).isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(grades, attendance, risks);
    }

    @Test void inactiveStudentIsNotUpdated() {
        user.setActive(false);
        simulator.tick();
        verifyNoInteractions(grades, attendance, risks);
    }

    @Test void newProfileHasNoCreditsSoNoGpaIsShown() {
        when(profiles.findByUserId(user.getId())).thenReturn(Optional.empty());
        when(profiles.save(any())).thenAnswer(call -> call.getArgument(0));
        when(profiles.findForRiskUpdateByUserId(any())).thenAnswer(call -> Optional.of(StudentProfile.builder().user(user).build()));

        simulator.tick();

        ArgumentCaptor<StudentProfile> created = ArgumentCaptor.forClass(StudentProfile.class);
        verify(profiles).save(created.capture());
        assertThat(created.getValue().getTotalCredits()).isNull();
        assertThat(created.getValue().getTotalEcts()).isNull();
        assertThat(created.getValue().getCumulativeGpa()).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test void existingProfileWithZeroCreditsGetsNullCredits() {
        StudentProfile profile = StudentProfile.builder().userId(user.getId()).user(user).totalCredits(0).totalEcts(0).build();
        when(profiles.findByUserId(user.getId())).thenReturn(Optional.of(profile));
        when(profiles.findForRiskUpdateByUserId(user.getId())).thenReturn(Optional.of(profile));

        simulator.tick();

        assertThat(profile.getTotalCredits()).isNull();
        assertThat(profile.getTotalEcts()).isNull();
    }

    @Test void updatesExistingRowsAndRecalculatesForEveryStep() {
        StudentProfile profile = StudentProfile.builder().userId(user.getId()).user(user).build();
        when(profiles.findByUserId(user.getId())).thenReturn(Optional.of(profile));
        when(profiles.findForRiskUpdateByUserId(user.getId())).thenReturn(Optional.of(profile));
        List<StudentGrade> storedGrades = new ArrayList<>();
        List<StudentAttendance> storedAttendance = new ArrayList<>();
        when(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(user.getId())).thenReturn(storedGrades);
        when(attendance.findByStudentIdOrderByYearDescTermDescLessonAsc(user.getId())).thenReturn(storedAttendance);
        when(grades.save(any())).thenAnswer(call -> {
            StudentGrade g = call.getArgument(0);
            if (!storedGrades.contains(g)) storedGrades.add(g);
            return g;
        });
        when(attendance.save(any())).thenAnswer(call -> {
            StudentAttendance a = call.getArgument(0);
            if (!storedAttendance.contains(a)) storedAttendance.add(a);
            return a;
        });
        for (int score : new int[]{95, 70, 40, 70, 95, 95}) {
            simulator.tick();
            assertThat(storedGrades).hasSize(3).allSatisfy(g ->
                    assertThat(g.getGrade()).isEqualByComparingTo(BigDecimal.valueOf(score)));
            assertThat(storedAttendance).hasSize(3);
        }
        verify(risks, times(6)).recalculate(user.getId());
        verify(users, never()).save(any());
    }
}
