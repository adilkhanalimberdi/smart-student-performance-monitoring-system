CREATE TABLE courses
(
    id          UUID                        NOT NULL,
    code        VARCHAR(32)                 NOT NULL,
    name        VARCHAR(255)                NOT NULL,
    description TEXT,
    credits     INTEGER                     NOT NULL,
    created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_courses PRIMARY KEY (id),
    CONSTRAINT uc_courses_code UNIQUE (code)
);

CREATE TABLE course_offerings
(
    id         UUID                        NOT NULL,
    course_id  UUID                        NOT NULL,
    teacher_id UUID                        NOT NULL,
    term_name  VARCHAR(64)                 NOT NULL,
    section    VARCHAR(32)                 NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_course_offerings PRIMARY KEY (id),
    CONSTRAINT fk_course_offerings_course FOREIGN KEY (course_id) REFERENCES courses (id),
    CONSTRAINT fk_course_offerings_teacher FOREIGN KEY (teacher_id) REFERENCES users (id)
);

CREATE TABLE student_profiles
(
    user_id            UUID                        NOT NULL,
    faculty            VARCHAR(255)                NOT NULL,
    program            VARCHAR(255)                NOT NULL,
    study_year         INTEGER                     NOT NULL,
    cumulative_gpa     DECIMAL(3, 2)               NOT NULL,
    total_credits      INTEGER,
    current_risk_score DECIMAL(5, 2)               NOT NULL,
    risk_level         VARCHAR(32)                 NOT NULL,
    advisor_id         UUID,
    updated_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_student_profiles PRIMARY KEY (user_id),
    CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_student_profiles_advisor FOREIGN KEY (advisor_id) REFERENCES users (id)
);

CREATE TABLE enrollments
(
    id                    UUID                        NOT NULL,
    student_id            UUID                        NOT NULL,
    offering_id           UUID                        NOT NULL,
    current_score         DECIMAL(5, 2)               NOT NULL,
    projected_final_score DECIMAL(5, 2),
    absence_rate          DECIMAL(5, 2)               NOT NULL,
    risk_indicator        VARCHAR(32)                 NOT NULL,

    CONSTRAINT pk_enrollments PRIMARY KEY (id),
    CONSTRAINT uc_enrollments UNIQUE (student_id, offering_id),
    CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_enrollments_offering FOREIGN KEY (offering_id) REFERENCES course_offerings (id)
);

CREATE TABLE assignments
(
    id          UUID                        NOT NULL,
    offering_id UUID                        NOT NULL,
    title       VARCHAR(255)                NOT NULL,
    type        VARCHAR(32)                 NOT NULL,
    weight      DECIMAL(5, 2)               NOT NULL,
    max_score   DECIMAL(5, 2)               NOT NULL,
    due_date    DATE,
    created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_assignments PRIMARY KEY (id),
    CONSTRAINT fk_assignments_offering FOREIGN KEY (offering_id) REFERENCES course_offerings (id)
);

CREATE TABLE assignment_grades
(
    id            UUID                        NOT NULL,
    assignment_id UUID                        NOT NULL,
    enrollment_id UUID                        NOT NULL,
    score         DECIMAL(5, 2),
    graded_by     UUID                        NOT NULL,
    graded_at     TIMESTAMP(6) WITH TIME ZONE,

    CONSTRAINT pk_assignment_grades PRIMARY KEY (id),
    CONSTRAINT uc_assignment_grades UNIQUE (assignment_id, enrollment_id),
    CONSTRAINT fk_assignment_grades_assignment FOREIGN KEY (assignment_id) REFERENCES assignments (id),
    CONSTRAINT fk_assignment_grades_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT fk_assignment_grades_teacher FOREIGN KEY (graded_by) REFERENCES users (id)
);

CREATE TABLE class_sessions
(
    id           UUID                        NOT NULL,
    offering_id  UUID                        NOT NULL,
    session_date DATE                        NOT NULL,
    topic        VARCHAR(255),
    created_at   TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_class_sessions PRIMARY KEY (id),
    CONSTRAINT fk_class_sessions_offering FOREIGN KEY (offering_id) REFERENCES course_offerings (id)
);

CREATE TABLE attendance_records
(
    id            UUID                        NOT NULL,
    session_id    UUID                        NOT NULL,
    enrollment_id UUID                        NOT NULL,
    status        VARCHAR(16)                 NOT NULL,
    marked_by     UUID                        NOT NULL,
    marked_at     TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_attendance_records PRIMARY KEY (id),
    CONSTRAINT uc_attendance_records UNIQUE (session_id, enrollment_id),
    CONSTRAINT fk_attendance_records_session FOREIGN KEY (session_id) REFERENCES class_sessions (id),
    CONSTRAINT fk_attendance_records_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT fk_attendance_records_teacher FOREIGN KEY (marked_by) REFERENCES users (id)
);

CREATE TABLE risk_thresholds
(
    id         UUID                        NOT NULL,
    metric_key VARCHAR(64)                 NOT NULL,
    weight     DECIMAL(5, 2)               NOT NULL,
    warn_value DECIMAL(5, 2)               NOT NULL,
    crit_value DECIMAL(5, 2)               NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_by UUID                        NOT NULL,

    CONSTRAINT pk_risk_thresholds PRIMARY KEY (id),
    CONSTRAINT fk_risk_thresholds_user FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE TABLE risk_score_snapshots
(
    id          UUID                        NOT NULL,
    user_id     UUID                        NOT NULL,
    score       DECIMAL(5, 2)               NOT NULL,
    level       VARCHAR(32)                 NOT NULL,
    computed_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_risk_score_snapshots PRIMARY KEY (id),
    CONSTRAINT fk_risk_score_snapshots_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE academic_alerts
(
    id                 UUID                        NOT NULL,
    user_id            UUID                        NOT NULL,
    related_student_id UUID,
    enrollment_id      UUID,
    title              VARCHAR(255)                NOT NULL,
    message            TEXT                        NOT NULL,
    alert_type         VARCHAR(32)                 NOT NULL,
    severity           VARCHAR(16)                 NOT NULL DEFAULT 'INFO',
    is_read            BOOLEAN                     NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_academic_alerts PRIMARY KEY (id),
    CONSTRAINT fk_academic_alerts_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_academic_alerts_student FOREIGN KEY (related_student_id) REFERENCES users (id),
    CONSTRAINT fk_academic_alerts_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id)
);

CREATE TABLE interventions
(
    id          UUID                        NOT NULL,
    student_id  UUID                        NOT NULL,
    advisor_id  UUID                        NOT NULL,
    note        TEXT                        NOT NULL,
    status      VARCHAR(16)                 NOT NULL,
    outcome     TEXT,
    created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    resolved_at TIMESTAMP(6) WITH TIME ZONE,

    CONSTRAINT pk_interventions PRIMARY KEY (id),
    CONSTRAINT fk_interventions_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_interventions_advisor FOREIGN KEY (advisor_id) REFERENCES users (id)
);

CREATE TABLE ai_insights
(
    id                  UUID                        NOT NULL,
    student_id          UUID                        NOT NULL,
    enrollment_id       UUID,
    summary_text        TEXT                        NOT NULL,
    recommendation_text TEXT                        NOT NULL,
    source_risk_score   DECIMAL(5, 2)               NOT NULL,
    generated_at        TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_ai_insights PRIMARY KEY (id),
    CONSTRAINT fk_ai_insights_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_ai_insights_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id)
);

CREATE TABLE transcript_records
(
    id             UUID                        NOT NULL,
    student_id     UUID                        NOT NULL,
    course_id      UUID                        NOT NULL,
    term_name      VARCHAR(64)                 NOT NULL,
    grade_point    DECIMAL(3, 2)               NOT NULL,
    letter_grade   VARCHAR(8)                  NOT NULL,
    credits_earned INTEGER                     NOT NULL,
    completed_at   TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_transcript_records PRIMARY KEY (id),
    CONSTRAINT fk_transcript_records_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_transcript_records_course FOREIGN KEY (course_id) REFERENCES courses (id)
);

CREATE INDEX idx_course_offerings_teacher ON course_offerings (teacher_id);
CREATE INDEX idx_enrollments_offering ON enrollments (offering_id);
CREATE INDEX idx_enrollments_student ON enrollments (student_id);
CREATE INDEX idx_assignments_offering ON assignments (offering_id);
CREATE INDEX idx_assignment_grades_assignment ON assignment_grades (assignment_id);
CREATE INDEX idx_assignment_grades_enrollment ON assignment_grades (enrollment_id);
CREATE INDEX idx_class_sessions_offering ON class_sessions (offering_id);
CREATE INDEX idx_attendance_records_session ON attendance_records (session_id);
CREATE INDEX idx_attendance_records_enrollment ON attendance_records (enrollment_id);
