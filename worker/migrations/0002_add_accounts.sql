ALTER TABLE players ADD COLUMN password_salt TEXT;
ALTER TABLE players ADD COLUMN password_digest TEXT;
ALTER TABLE players ADD COLUMN password_iterations INTEGER;
ALTER TABLE players ADD COLUMN failed_logins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN locked_until TEXT;
ALTER TABLE players ADD COLUMN save_json TEXT;
ALTER TABLE players ADD COLUMN save_updated_at TEXT;

CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    token_digest TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE UNIQUE INDEX index_sessions_on_token_digest ON sessions (token_digest);
CREATE INDEX index_sessions_on_player_id ON sessions (player_id);
