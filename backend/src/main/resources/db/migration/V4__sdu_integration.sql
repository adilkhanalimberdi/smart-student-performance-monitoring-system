-- Academic data now comes from SDU Platform (Connect SDU OAuth integration).
-- The manual teacher gradebook model is removed.

-- 1. Drop the teacher gradebook model
ALTER TABLE academic_alerts DROP CONSTRAINT IF EXISTS fk_academic_alerts_enrollment;
ALTER TABLE academic_alerts DROP COLUMN IF EXISTS enrollment_id;
ALTER TABLE ai_insights DROP CONSTRAINT IF EXISTS fk_ai_insights_enrollment;
ALTER TABLE ai_insights DROP COLUMN IF EXISTS enrollment_id;

DROP TABLE IF EXISTS attendance_records;
DROP TABLE IF EXISTS class_sessions;
DROP TABLE IF EXISTS assignment_grades;
DROP TABLE IF EXISTS assignments;
DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS course_offerings;
DROP TABLE IF EXISTS transcript_records;
DROP TABLE IF EXISTS courses;

-- 2. Remove the TEACHER role
DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE role = 'TEACHER');
UPDATE risk_thresholds SET updated_by = (SELECT id FROM users WHERE role = 'ADMIN' ORDER BY created_at LIMIT 1)
WHERE updated_by IN (SELECT id FROM users WHERE role = 'TEACHER');
DELETE FROM academic_alerts WHERE user_id IN (SELECT id FROM users WHERE role = 'TEACHER');
DELETE FROM users WHERE role = 'TEACHER';

ALTER TABLE users DROP CONSTRAINT chk_users_role;
ALTER TABLE users ADD CONSTRAINT chk_users_role CHECK (role IN ('ADMIN', 'STUDENT', 'ADVISOR'));

-- 3. Users signed in through SDU have no local password
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ADD COLUMN sdu_student_id VARCHAR(32);
ALTER TABLE users ADD CONSTRAINT uc_users_sdu_student_id UNIQUE (sdu_student_id);

-- 4. Student profile filled from the SDU academic profile
ALTER TABLE student_profiles ALTER COLUMN faculty DROP NOT NULL;
ALTER TABLE student_profiles ALTER COLUMN program DROP NOT NULL;
ALTER TABLE student_profiles ALTER COLUMN study_year DROP NOT NULL;
ALTER TABLE student_profiles ADD COLUMN sdu_advisor_name VARCHAR(255);
ALTER TABLE student_profiles ADD COLUMN grant_type VARCHAR(255);
ALTER TABLE student_profiles ADD COLUMN sdu_status VARCHAR(255);
ALTER TABLE student_profiles ADD COLUMN total_ects INTEGER;

-- 5. OAuth state
CREATE TABLE sdu_connections
(
    user_id          UUID                        NOT NULL,
    access_token_enc TEXT,
    scope            VARCHAR(512),
    expires_at       TIMESTAMP(6) WITH TIME ZONE,
    status           VARCHAR(32)                 NOT NULL,
    connected_at     TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    last_sync_at     TIMESTAMP(6) WITH TIME ZONE,
    last_sync_status VARCHAR(32),
    last_sync_error  VARCHAR(1024),

    CONSTRAINT pk_sdu_connections PRIMARY KEY (user_id),
    CONSTRAINT fk_sdu_connections_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE sdu_auth_attempts
(
    state_hash           VARCHAR(64)                 NOT NULL,
    browser_binding_hash VARCHAR(64)                 NOT NULL,
    code_verifier        VARCHAR(128)                NOT NULL,
    created_at           TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    expires_at           TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    consumed_at          TIMESTAMP(6) WITH TIME ZONE,

    CONSTRAINT pk_sdu_auth_attempts PRIMARY KEY (state_hash)
);

CREATE TABLE sdu_login_codes
(
    code_hash   VARCHAR(64)                 NOT NULL,
    user_id     UUID                        NOT NULL,
    expires_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP(6) WITH TIME ZONE,

    CONSTRAINT pk_sdu_login_codes PRIMARY KEY (code_hash),
    CONSTRAINT fk_sdu_login_codes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- 6. Academic data synced from SDU
CREATE TABLE student_grades
(
    id            UUID                        NOT NULL,
    student_id    UUID                        NOT NULL,
    year          INTEGER                     NOT NULL,
    term          INTEGER                     NOT NULL,
    lesson        VARCHAR(255)                NOT NULL,
    grade         DECIMAL(6, 2),
    letter_grade  VARCHAR(8),
    credits       DECIMAL(5, 2),
    ects          DECIMAL(5, 2),
    pf_grade      VARCHAR(32),
    fin_grade     DECIMAL(6, 2),
    fetched_at    TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_student_grades PRIMARY KEY (id),
    CONSTRAINT fk_student_grades_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE student_attendance
(
    id              UUID                        NOT NULL,
    student_id      UUID                        NOT NULL,
    year            INTEGER                     NOT NULL,
    term            INTEGER                     NOT NULL,
    lesson          VARCHAR(255)                NOT NULL,
    absence_percent DECIMAL(5, 2),
    fetched_at      TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_student_attendance PRIMARY KEY (id),
    CONSTRAINT fk_student_attendance_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE schedule_entries
(
    id          UUID                        NOT NULL,
    student_id  UUID                        NOT NULL,
    year        INTEGER,
    term        INTEGER,
    course_code VARCHAR(64),
    course_name VARCHAR(255),
    section     VARCHAR(64),
    lesson_type VARCHAR(64),
    day_of_week VARCHAR(32),
    start_time  VARCHAR(16),
    end_time    VARCHAR(16),
    room        VARCHAR(64),
    building    VARCHAR(255),
    teacher     VARCHAR(255),
    is_online   BOOLEAN,
    fetched_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_schedule_entries PRIMARY KEY (id),
    CONSTRAINT fk_schedule_entries_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE curriculum_courses
(
    id             UUID                        NOT NULL,
    student_id     UUID                        NOT NULL,
    semester       INTEGER,
    course_code    VARCHAR(64)                 NOT NULL,
    course_name    VARCHAR(255),
    credits        DECIMAL(5, 2),
    ects           DECIMAL(5, 2),
    passed         BOOLEAN,
    course_type    VARCHAR(64),
    elective_group VARCHAR(255),
    theory_hours   INTEGER,
    practice_hours INTEGER,
    requisites     VARCHAR(1024),
    status         VARCHAR(64),
    fetched_at     TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_curriculum_courses PRIMARY KEY (id),
    CONSTRAINT fk_curriculum_courses_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE transcript_records
(
    id                UUID                        NOT NULL,
    student_id        UUID                        NOT NULL,
    semester          INTEGER,
    course_code       VARCHAR(64)                 NOT NULL,
    course_name       VARCHAR(255),
    credits           DECIMAL(5, 2),
    ects              DECIMAL(5, 2),
    grade             VARCHAR(32),
    grade_percent     DECIMAL(6, 2),
    letter_grade      VARCHAR(8),
    grade_point       DECIMAL(4, 2),
    traditional_grade VARCHAR(64),
    fetched_at        TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_transcript_records PRIMARY KEY (id),
    CONSTRAINT fk_transcript_records_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE moodle_deadlines
(
    id              UUID                        NOT NULL,
    student_id      UUID                        NOT NULL,
    assignment_id   BIGINT,
    assignment_name VARCHAR(512),
    course_name     VARCHAR(512),
    deadline        TIMESTAMP(6) WITH TIME ZONE,
    cmid            BIGINT,
    fetched_at      TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_moodle_deadlines PRIMARY KEY (id),
    CONSTRAINT fk_moodle_deadlines_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_student_grades_student_period ON student_grades (student_id, year, term);
CREATE INDEX idx_student_attendance_student_period ON student_attendance (student_id, year, term);
CREATE INDEX idx_schedule_entries_student ON schedule_entries (student_id);
CREATE INDEX idx_curriculum_courses_student ON curriculum_courses (student_id);
CREATE INDEX idx_transcript_records_student ON transcript_records (student_id);
CREATE INDEX idx_moodle_deadlines_student ON moodle_deadlines (student_id);
CREATE INDEX idx_risk_score_snapshots_user ON risk_score_snapshots (user_id, computed_at);
CREATE INDEX idx_student_profiles_advisor ON student_profiles (advisor_id);

-- 7. Risk metrics changed meaning (absence %, SDU grade, GPA); old rows are reset to defaults
DELETE FROM risk_thresholds;
