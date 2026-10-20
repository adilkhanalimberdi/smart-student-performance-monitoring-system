-- Datasets the last sync could not refresh, so the UI can tell "SDU did not answer" apart from "no records"
ALTER TABLE sdu_connections
    ADD COLUMN last_sync_failed VARCHAR(255);
