# Database schema

PostgreSQL, managed by Flyway (`backend/src/main/resources/db/migration`, V1–V7). This diagram matches the
schema after `V4__sdu_integration.sql`, which replaced the manual teacher gradebook with data synced from
SDU Platform, `V5__drop_moodle_deadlines.sql`, which removed Moodle deadlines, `V6__sdu_sync_failed_datasets.sql`
and `V7__sdu_sync_dataset_state.sql`, which record the sync state of every SDU dataset.

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o| student_profiles : "student"
    users ||--o{ student_profiles : "advises"
    users ||--o| sdu_connections : "SDU token"
    users ||--o{ sdu_sync_datasets : "sync state"
    users ||--o{ sdu_login_codes : "one-time codes"
    users ||--o{ student_grades : ""
    users ||--o{ student_attendance : ""
    users ||--o{ schedule_entries : ""
    users ||--o{ curriculum_courses : ""
    users ||--o{ transcript_records : ""
    users ||--o{ risk_score_snapshots : ""
    users ||--o{ academic_alerts : "receives"
    users ||--o{ interventions : "student / advisor"
    users ||--o{ ai_insights : ""
    users ||--o{ risk_thresholds : "updated by"

    users {
        uuid id PK
        varchar username UK
        varchar password "null for SDU-only students"
        varchar email
        varchar full_name
        varchar role "STUDENT | ADVISOR | ADMIN"
        boolean is_active
        varchar sdu_student_id UK
    }
    student_profiles {
        uuid user_id PK,FK
        uuid advisor_id FK
        varchar program
        varchar sdu_advisor_name
        varchar grant_type
        varchar sdu_status
        decimal cumulative_gpa
        int total_credits
        int total_ects
        decimal current_risk_score
        varchar risk_level
        timestamptz risk_computed_at
    }
    sdu_connections {
        uuid user_id PK,FK
        text access_token_enc "AES-GCM"
        varchar scope
        timestamptz expires_at
        varchar status "CONNECTED | EXPIRED | RECONNECT_REQUIRED | REVOKED"
        timestamptz last_sync_at
        varchar last_sync_status
        varchar last_sync_error
        varchar last_sync_failed "datasets failing now, comma-separated"
        timestamptz last_success_at "last sync with every dataset current"
    }
    sdu_sync_datasets {
        uuid student_id PK,FK
        varchar dataset PK "profile | grades | attendance | schedule | transcript | curriculum"
        timestamptz last_attempt_at
        timestamptz last_success_at
        varchar error_code "null when the last attempt succeeded"
        varchar error_message
        varchar failed_periods "grades/attendance, e.g. 2024-2,2025-1"
        int consecutive_failures
    }
    sdu_auth_attempts {
        varchar state_hash PK
        varchar browser_binding_hash
        varchar code_verifier
        timestamptz expires_at
        timestamptz consumed_at
    }
    sdu_login_codes {
        varchar code_hash PK
        uuid user_id FK
        timestamptz expires_at
        timestamptz consumed_at
    }
    student_grades {
        uuid id PK
        uuid student_id FK
        int year
        int term
        varchar lesson
        decimal grade
        varchar letter_grade
        decimal credits
        decimal ects
        decimal fin_grade
    }
    student_attendance {
        uuid id PK
        uuid student_id FK
        int year
        int term
        varchar lesson
        decimal absence_percent "share of missed classes"
    }
    schedule_entries {
        uuid id PK
        uuid student_id FK
        varchar course_code
        varchar lesson_type
        varchar day_of_week
        varchar start_time
        varchar end_time
        varchar room
        varchar teacher
        boolean is_online
    }
    curriculum_courses {
        uuid id PK
        uuid student_id FK
        int semester
        varchar course_code
        decimal credits
        boolean passed
        varchar course_type
    }
    transcript_records {
        uuid id PK
        uuid student_id FK
        int semester
        varchar course_code
        decimal credits
        varchar letter_grade
        decimal grade_point
    }
    risk_thresholds {
        uuid id PK
        varchar metric_key "ABSENCE | CURRENT_GRADE | GPA | THRESHOLDS"
        decimal weight
        decimal warn_value
        decimal crit_value
        uuid updated_by FK
    }
    risk_score_snapshots {
        uuid id PK
        uuid user_id FK
        decimal score
        varchar level
        timestamptz computed_at
    }
    academic_alerts {
        uuid id PK
        uuid user_id FK "recipient"
        uuid related_student_id FK
        varchar title
        text message
        varchar alert_type
        varchar severity
        boolean is_read
        varchar dedupe_key "one-time events, unique per user (V8)"
    }
    interventions {
        uuid id PK
        uuid student_id FK
        uuid advisor_id FK
        text note
        varchar status
        text outcome
    }
    ai_insights {
        uuid id PK
        uuid student_id FK
        text summary_text
        text recommendation_text
        decimal source_risk_score
    }
    refresh_tokens {
        bigint id PK
        varchar token UK
        uuid user_id FK
        timestamptz expiration
    }
```

## Notes

- Every SDU-synced table carries `fetched_at`: when SDU Platform finished reading that data. The UI shows it
  so stale data is never presented as current.
- Synced tables are replaced per student (and per term for the quick sync) inside one transaction; if SDU
  fails for one dataset, the previous rows stay.
- `sdu_sync_datasets` drives the retry: the next sync reads only datasets with an `error_code` and, for
  grades and absences, only the terms in `failed_periods`. `sdu_connections.last_sync_failed` is the derived
  summary kept for the admin roster.
- `interventions` and `ai_insights` exist in the schema for Sprints 6–7 and have no application code yet.
