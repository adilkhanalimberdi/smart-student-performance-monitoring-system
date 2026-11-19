-- When the risk score was last calculated, even when the score did not change (snapshots are stored only on a
-- change, so the newest snapshot can be weeks older than the data). Additive and nullable: existing rows stay
-- NULL until their next recalculation (at the latest the nightly sync), and the previous release ignores it.
ALTER TABLE student_profiles ADD COLUMN risk_computed_at TIMESTAMP(6) WITH TIME ZONE;
