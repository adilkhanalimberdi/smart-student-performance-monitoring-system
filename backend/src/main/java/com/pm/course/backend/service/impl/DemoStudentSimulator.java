package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.*;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.RiskService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Opt-in simulation of a dedicated local student; never touches SDU-linked accounts. */
@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.demo.enabled", havingValue = "true")
public class DemoStudentSimulator {
    private static final String USERNAME = "demo.student";
    private static final String EMAIL = "demo.student@sspms.invalid";
    private static final List<String> COURSES = List.of("Demo: Databases", "Demo: Programming", "Demo: Mathematics");
    private static final int[] GRADES = {95, 70, 40, 70, 95};
    private static final int[] ABSENCES = {0, 15, 30, 15, 0};

    private final UserRepository users;
    private final StudentProfileRepository profiles;
    private final StudentGradeRepository grades;
    private final StudentAttendanceRepository attendance;
    private final PasswordEncoder passwordEncoder;
    private final RiskService riskService;
    private final TransactionTemplate transactions;

    @Value("${app.demo.password}")
    private String password;
    private int step;

    @Scheduled(initialDelayString = "${app.demo.initial-delay-ms:5000}", fixedDelayString = "${app.demo.interval-ms:43200000}")
    public synchronized void tick() {
        transactions.executeWithoutResult(status -> simulateStep());
        step = (step + 1) % GRADES.length;
    }

    private void simulateStep() {
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("APP_DEMO_PASSWORD must be set for demonstration mode");
        }
        User user = users.findByUsername(USERNAME).orElseGet(() -> users.save(User.builder()
                .username(USERNAME).email(EMAIL).fullName("Demo Student")
                .password(passwordEncoder.encode(password)).role(UserRole.STUDENT).isActive(true).build()));
        if (user.getRole() != UserRole.STUDENT || user.getSduStudentId() != null || !EMAIL.equals(user.getEmail())) {
            throw new IllegalStateException("Demo username is occupied by another account; simulation refused");
        }
        if (!user.isActive()) return;
        StudentProfile profile = profiles.findByUserId(user.getId()).orElseGet(() -> profiles.save(StudentProfile.builder()
                .user(user).faculty("Demonstration").program("Computer Science").studyYear(2)
                                // No transcript is simulated: null credits keep the GPA hidden instead of showing 0.00
                .cumulativeGpa(BigDecimal.ZERO).totalCredits(null).totalEcts(null)
                .currentRiskScore(BigDecimal.ZERO).riskLevel(RiskLevel.LOW).build()));
        // Serialize updates with normal risk recalculation for this student.
        StudentProfile locked = profiles.findForRiskUpdateByUserId(profile.getUserId()).orElseThrow();
        // Profiles created before this fix have 0 credits, which showed a GPA of 0.00 without any transcript
        if (Integer.valueOf(0).equals(locked.getTotalCredits())) {
            locked.setTotalCredits(null);
            locked.setTotalEcts(null);
        }
        List<StudentGrade> existingGrades = grades.findByStudentIdOrderByYearDescTermDescLessonAsc(user.getId());
        List<StudentAttendance> existingAttendance = attendance.findByStudentIdOrderByYearDescTermDescLessonAsc(user.getId());
        Instant now = Instant.now();
        for (String course : COURSES) {
            StudentGrade grade = existingGrades.stream().filter(g -> course.equals(g.getLesson())).findFirst()
                    .orElseGet(() -> StudentGrade.builder().studentId(user.getId()).year(2026).term(1)
                            .lesson(course).credits(new BigDecimal("3")).ects(new BigDecimal("5")).build());
            grade.setGrade(BigDecimal.valueOf(GRADES[step]));
            grade.setFetchedAt(now);
            grades.save(grade);
            StudentAttendance record = existingAttendance.stream().filter(a -> course.equals(a.getLesson())).findFirst()
                    .orElseGet(() -> StudentAttendance.builder().studentId(user.getId()).year(2026).term(1).lesson(course).build());
            record.setAbsencePercent(BigDecimal.valueOf(ABSENCES[step]));
            record.setFetchedAt(now);
            attendance.save(record);
        }
        riskService.recalculate(user.getId());
    }
}
