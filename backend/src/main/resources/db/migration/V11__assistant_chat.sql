-- Assistant chat (AI_ASSISTANT section 3). New tables only, so the previous release is unaffected.
CREATE TABLE ai_conversations
(
    id         UUID                        NOT NULL,
    owner_id   UUID                        NOT NULL,
    student_id UUID                        NOT NULL,
    title      VARCHAR(160)                NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_ai_conversations PRIMARY KEY (id),
    CONSTRAINT fk_ai_conversations_owner FOREIGN KEY (owner_id) REFERENCES users (id),
    CONSTRAINT fk_ai_conversations_student FOREIGN KEY (student_id) REFERENCES users (id)
);
CREATE INDEX idx_ai_conversations_owner ON ai_conversations (owner_id, updated_at DESC);

CREATE TABLE ai_messages
(
    id                UUID                        NOT NULL,
    conversation_id   UUID                        NOT NULL,
    role              VARCHAR(16)                 NOT NULL,
    content           TEXT                        NOT NULL,
    status            VARCHAR(16)                 NOT NULL,
    model             VARCHAR(128),
    client_message_id UUID,
    attempt           INTEGER                     NOT NULL DEFAULT 1,
    created_at        TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at        TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_ai_messages PRIMARY KEY (id),
    CONSTRAINT fk_ai_messages_conversation FOREIGN KEY (conversation_id) REFERENCES ai_conversations (id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_messages_role CHECK (role IN ('USER', 'ASSISTANT')),
    CONSTRAINT ck_ai_messages_status CHECK (status IN ('PENDING', 'COMPLETE', 'FAILED'))
);
CREATE INDEX idx_ai_messages_conversation ON ai_messages (conversation_id, created_at);
CREATE UNIQUE INDEX uq_ai_messages_client_id ON ai_messages (conversation_id, client_message_id) WHERE client_message_id IS NOT NULL;

-- Questions per user and day; survives deleting a conversation, so the daily limit cannot be reset that way
CREATE TABLE ai_daily_usage
(
    user_id    UUID    NOT NULL,
    usage_date DATE    NOT NULL,
    questions  INTEGER NOT NULL,

    CONSTRAINT pk_ai_daily_usage PRIMARY KEY (user_id, usage_date),
    CONSTRAINT fk_ai_daily_usage_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE ai_consents
(
    user_id     UUID                        NOT NULL,
    accepted_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,

    CONSTRAINT pk_ai_consents PRIMARY KEY (user_id),
    CONSTRAINT fk_ai_consents_user FOREIGN KEY (user_id) REFERENCES users (id)
);
