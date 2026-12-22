-- SQLite refuses to drop a column that an index uses, so the index goes first.
DROP INDEX index_players_on_stamps_and_tips_cents_and_submitted_at;
ALTER TABLE players DROP COLUMN stamps;
CREATE INDEX index_players_on_tips_cents_and_submitted_at ON players (tips_cents, submitted_at);
