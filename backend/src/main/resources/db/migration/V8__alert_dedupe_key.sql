-- One alert per event: e.g. "absence cutoff crossed in this course this term" is sent once, not on every sync.
-- Additive and nullable: existing alerts keep NULL and are unaffected.
ALTER TABLE academic_alerts ADD COLUMN dedupe_key VARCHAR(128);
CREATE UNIQUE INDEX uq_academic_alerts_user_dedupe ON academic_alerts (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
