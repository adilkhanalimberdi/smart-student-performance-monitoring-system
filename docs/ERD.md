# Database schema

PostgreSQL, managed by Flyway (`backend/src/main/resources/db/migration`, V1–V14). This diagram matches the
schema after V14. `V4` replaced the manual teacher gradebook with data synced from SDU Platform, `V5` removed Moodle
deadlines, `V6` and `V7` record the sync state of every SDU dataset, `V8` makes one-time alerts unique, `V9` keeps when
the risk was last computed, `V10` the source of an AI insight, `V11` the assistant's conversations, `V12` completes
the interventions, `V13` stores token use and which AI services a user accepted, `V14` links a user to a Telegram chat for alerts.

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
    users ||--o{ ai_conversations : "owner / student"
    ai_conversations ||--o{ ai_messages : ""
    users ||--o| ai_consents : "AI notice"
    users ||--o{ ai_daily_usage : "questions per day"
    users ||--o| telegram_links : "Telegram alerts"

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
        varchar status "OPEN | RESOLVED"
        text outcome
        timestamptz created_at
        timestamptz resolved_at
        timestamptz updated_at
    }
    ai_insights {
        uuid id PK
        uuid student_id FK
        text summary_text
        text recommendation_text
        decimal source_risk_score "the stored score it explains"
        varchar source_risk_level
        timestamptz source_computed_at
        varchar main_factor
        varchar model
        varchar trigger_type
        timestamptz generated_at
    }
    ai_conversations {
        uuid id PK
        uuid owner_id FK
        uuid student_id FK "whom it is about"
        varchar title
    }
    ai_messages {
        uuid id PK
        uuid conversation_id FK
        varchar role
        text content "grows while the answer is written"
        varchar status "PENDING | COMPLETE | FAILED"
        varchar model
        uuid client_message_id "repeated request, same answer"
        int attempt
        int input_tokens
        int output_tokens
    }
    ai_consents {
        uuid user_id PK,FK
        timestamptz accepted_at
        int notice_version
        varchar providers "services the notice named"
    }
    ai_daily_usage {
        uuid user_id PK,FK
        date usage_date PK
        int questions
    }
    refresh_tokens {
        bigint id PK
        varchar token UK
        uuid user_id FK
        timestamptz expiration
    }
    telegram_links {
        uuid user_id PK, FK
        bigint chat_id UK
        varchar link_code_hash UK "SHA-256, 10 minutes"
        timestamptz link_code_expires_at
        timestamptz connected_at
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
- An insight keeps the score and level it explains, so it can be shown as outdated when they change.
- Conversations belong to their owner; deleting them does not reset `ai_daily_usage`.
- `telegram_links` keeps only the hash of the one-time link code; deleting the user deletes the link.
