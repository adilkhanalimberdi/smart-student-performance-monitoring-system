-- When the risk score was last calculated, even when the score did not change (snapshots are stored only on a
-- change). It is the calculation time, not the age of the data: a formula change recalculates old data too.
-- Additive and nullable: existing rows stay NULL until their next recalculation, which needs every risk input
-- synced at least once, and the previous release ignores the column.
ALTER TABLE student_profiles ADD COLUMN risk_computed_at TIMESTAMP(6) WITH TIME ZONE;
