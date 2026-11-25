-- US18: what each stored insight was generated from, so the panel can tell an outdated insight and late answers
-- can be discarded. Additive and nullable; the table had no rows before this release, the previous release ignores
-- the columns.
ALTER TABLE ai_insights ADD COLUMN source_risk_level VARCHAR(16);
ALTER TABLE ai_insights ADD COLUMN source_computed_at TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE ai_insights ADD COLUMN main_factor VARCHAR(32);
ALTER TABLE ai_insights ADD COLUMN model VARCHAR(128);
ALTER TABLE ai_insights ADD COLUMN trigger_type VARCHAR(32);
CREATE INDEX idx_ai_insights_student_generated ON ai_insights (student_id, generated_at DESC);
