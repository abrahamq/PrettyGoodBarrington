export const TOP = 10;
const MAX_TIPS_CENTS = 100_000;

const RANKED = 'ORDER BY tips_cents DESC, submitted_at ASC, id ASC';
export const PLAYER_COLUMNS = 'id, name, tips_cents, submitted_at';

export interface Player {
    id: number;
    name: string;
    tipsCents: number;
    submittedAt: string;
}

export interface Entry {
    rank: number;
    name: string;
    tipsCents: number;
}

export interface Scores {
    tipsCents: unknown;
}

export type Recorded = { ok: true; player: Player } | { ok: false; error: 'bad_score' };

export interface PlayerRow {
    id: number;
    name: string;
    tips_cents: number;
    submitted_at: string;
}

export async function recordProgress(db: D1Database, player: Player, progress: Scores, now = new Date()): Promise<Recorded> {
    const tipsCents = toInteger(progress.tipsCents);
    if (tipsCents === null || Math.max(tipsCents, 0) > MAX_TIPS_CENTS) {
        return { ok: false, error: 'bad_score' };
    }

    // SQLite reads every column on the right side before it writes, so the CASE compares with the stored score.
    const row = await db
        .prepare(
            'UPDATE players SET tips_cents = max(tips_cents, ?1), ' +
            'submitted_at = CASE WHEN ?1 > tips_cents THEN ?2 ELSE submitted_at END, updated_at = ?2 ' +
            `WHERE id = ?3 RETURNING ${PLAYER_COLUMNS}`
        )
        .bind(tipsCents, now.toISOString(), player.id)
        .first<PlayerRow>();

    return { ok: true, player: toPlayer(row!) };
}

export async function topPlayers(db: D1Database): Promise<Entry[]> {
    const { results } = await db.prepare(`SELECT ${PLAYER_COLUMNS} FROM players ${RANKED} LIMIT ?`).bind(TOP).all<PlayerRow>();
    return results.map((row, index) => toEntry(toPlayer(row), index + 1));
}

export async function rankOf(db: D1Database, player: Player): Promise<number> {
    const ahead = await db
        .prepare(
            'SELECT COUNT(*) AS ahead FROM players WHERE tips_cents > ?1 ' +
            'OR (tips_cents = ?1 AND (submitted_at < ?2 OR (submitted_at = ?2 AND id < ?3)))'
        )
        .bind(player.tipsCents, player.submittedAt, player.id)
        .first<number>('ahead');

    return (ahead ?? 0) + 1;
}

export function toEntry(player: Player, rank: number): Entry {
    return { rank, name: player.name, tipsCents: player.tipsCents };
}

export function toPlayer(row: PlayerRow): Player {
    return { id: row.id, name: row.name, tipsCents: row.tips_cents, submittedAt: row.submitted_at };
}

function toInteger(value: unknown): number | null {
    if (typeof value === 'number') {
        return Number.isInteger(value) ? value : null;
    }
    return typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : null;
}
