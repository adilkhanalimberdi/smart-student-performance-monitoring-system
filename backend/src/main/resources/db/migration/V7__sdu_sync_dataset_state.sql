-- Per-dataset sync state: record exactly what succeeded/failed last, so a retry only refetches what failed
-- and the connection's overall "last success" no longer depends on a single comma-separated summary column.
ALTER TABLE sdu_connections ADD COLUMN last_success_at TIMESTAMP(6) WITH TIME ZONE;
UPDATE sdu_connections SET last_success_at = last_sync_at WHERE last_sync_status = 'SUCCESS';

CREATE TABLE sdu_sync_datasets
(
    student_id           UUID         NOT NULL,
    dataset              VARCHAR(32)  NOT NULL, -- profile|grades|attendance|schedule|transcript|curriculum
    last_attempt_at      TIMESTAMP(6) WITH TIME ZONE,
    last_success_at      TIMESTAMP(6) WITH TIME ZONE,
    error_code           VARCHAR(64),           -- null when the last attempt succeeded
    error_message        VARCHAR(1024),
    failed_periods       VARCHAR(512),          -- grades/attendance only, e.g. "2024-2,2025-1"
    consecutive_failures INTEGER      NOT NULL DEFAULT 0,

    CONSTRAINT pk_sdu_sync_datasets PRIMARY KEY (student_id, dataset),
    CONSTRAINT fk_sdu_sync_datasets_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
);
