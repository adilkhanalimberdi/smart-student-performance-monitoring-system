-- Telegram notifications (D35): one row per user who connected the bot or is connecting it. The link code is kept as a
-- SHA-256 hash only, like a password; the chat id is all that is needed to send. Deleting the user deletes the row.
CREATE TABLE telegram_links (
    user_id              UUID PRIMARY KEY,
    chat_id              BIGINT UNIQUE,
    link_code_hash       VARCHAR(64) UNIQUE,
    link_code_expires_at TIMESTAMP(6) WITH TIME ZONE,
    connected_at         TIMESTAMP(6) WITH TIME ZONE,
    created_at           TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    updated_at           TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_telegram_links_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
