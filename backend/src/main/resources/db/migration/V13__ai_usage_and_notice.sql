-- Claude as the AI provider (D29). New columns with defaults only, so the previous release is unaffected.
-- What an answer cost: tokens are numbers, never the text of a prompt.
ALTER TABLE ai_messages ADD COLUMN input_tokens INTEGER;
ALTER TABLE ai_messages ADD COLUMN output_tokens INTEGER;

-- What the user accepted: the version of the notice's text, and the services it named at that moment. Version 1 did
-- not mention the advisors' notes, so everyone is asked again; a service added later is asked about too.
ALTER TABLE ai_consents ADD COLUMN notice_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE ai_consents ADD COLUMN providers VARCHAR(64) NOT NULL DEFAULT '';
