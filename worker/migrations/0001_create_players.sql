CREATE TABLE players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    token_digest TEXT NOT NULL,
    stamps INTEGER NOT NULL DEFAULT 0,
    tips_cents INTEGER NOT NULL DEFAULT 0,
    submitted_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX index_players_on_name ON players (name);
CREATE UNIQUE INDEX index_players_on_token_digest ON players (token_digest);
CREATE INDEX index_players_on_stamps_and_tips_cents_and_submitted_at ON players (stamps, tips_cents, submitted_at);
