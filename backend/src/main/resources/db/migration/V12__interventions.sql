-- US19 intervention log (WP-2.2): the V3 table gets an update time, a status check and the indexes its lists use.
-- Production had no rows when this was written; the update keeps the NOT NULL safe anyway.
ALTER TABLE interventions ADD COLUMN updated_at TIMESTAMP(6) WITH TIME ZONE;
UPDATE interventions SET updated_at = COALESCE(resolved_at, created_at);
ALTER TABLE interventions ALTER COLUMN updated_at SET NOT NULL;

ALTER TABLE interventions ADD CONSTRAINT ck_interventions_status CHECK (status IN ('OPEN', 'RESOLVED'));

CREATE INDEX idx_interventions_student ON interventions (student_id, created_at DESC);
CREATE INDEX idx_interventions_advisor_status ON interventions (advisor_id, status);
