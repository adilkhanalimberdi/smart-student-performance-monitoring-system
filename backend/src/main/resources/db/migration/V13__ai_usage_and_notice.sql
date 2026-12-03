-- Claude as the AI provider (D29). New columns with defaults only, so the previous release is unaffected.
-- What an answer cost: tokens are numbers, never the text of a prompt.
ALTER TABLE ai_messages ADD COLUMN input_tokens INTEGER;
ALTER TABLE ai_messages ADD COLUMN output_tokens INTEGER;

-- Which version of the AI notice the user accepted. Version 1 named neither Claude nor the advisors' notes, so
-- everyone is asked again for the current version.
ALTER TABLE ai_consents ADD COLUMN notice_version INTEGER NOT NULL DEFAULT 1;
