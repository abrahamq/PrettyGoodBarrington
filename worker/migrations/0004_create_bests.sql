-- One row for each player and board: their best score there, and when they reached it.
CREATE TABLE bests (
    player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    board TEXT NOT NULL,
    value INTEGER NOT NULL,
    reached_at TEXT NOT NULL,
    PRIMARY KEY (player_id, board)
);

CREATE INDEX index_bests_on_board_and_value ON bests (board, value);

-- The money board starts with what players sent to the old one.
INSERT INTO bests (player_id, board, value, reached_at)
SELECT id, 'money', tips_cents, submitted_at FROM players WHERE tips_cents > 0;
