import { nameProblem, tidyName, type NameProblem } from './names.ts';

export const TOP = 10;
const MAX_STAMPS = 8;
const MAX_TIPS_CENTS = 100_000;
const TOKEN_BYTES = 24;

const RANKED = 'ORDER BY stamps DESC, tips_cents DESC, submitted_at ASC, id ASC';
const COLUMNS = 'id, name, stamps, tips_cents, submitted_at';

export interface Player {
    id: number;
    name: string;
    stamps: number;
    tipsCents: number;
    submittedAt: string;
}

export interface Entry {
    rank: number;
    name: string;
    stamps: number;
    tipsCents: number;
}

export interface Scores {
    stamps: unknown;
    tipsCents: unknown;
}

export type IssueError = NameProblem | 'name_taken' | 'bad_score';

export type Issued = { ok: true; token: string; player: Player } | { ok: false; error: IssueError };

export type Recorded = { ok: true; player: Player } | { ok: false; error: 'bad_score' };

interface PlayerRow {
    id: number;
    name: string;
    stamps: number;
    tips_cents: number;
    submitted_at: string;
}

export async function issuePlayer(db: D1Database, input: Scores & { name: unknown }, now = new Date()): Promise<Issued> {
    const name = tidyName(input.name);
    const problem = nameProblem(name);
    if (problem) {
        return { ok: false, error: problem };
    }
    if (await db.prepare('SELECT 1 FROM players WHERE name = ?').bind(name).first()) {
        return { ok: false, error: 'name_taken' };
    }

    const stamps = toInteger(input.stamps);
    const tipsCents = toInteger(input.tipsCents);
    if (stamps === null || tipsCents === null || !inRange(stamps, tipsCents)) {
        return { ok: false, error: 'bad_score' };
    }

    const token = newToken();
    const at = now.toISOString();
    try {
        const row = await db
            .prepare(
                'INSERT INTO players (name, token_digest, stamps, tips_cents, submitted_at, created_at, updated_at) ' +
                `VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?5) RETURNING ${COLUMNS}`
            )
            .bind(name, await digest(token), stamps, tipsCents, at)
            .first<PlayerRow>();

        return { ok: true, token, player: toPlayer(row!) };
    } catch (error) {
        // Two players can ask for the same free name at the same time; the unique index stops the second.
        if (String(error).includes('UNIQUE constraint failed: players.name')) {
            return { ok: false, error: 'name_taken' };
        }
        throw error;
    }
}

export async function findByToken(db: D1Database, token: string | null): Promise<Player | null> {
    if (!token) {
        return null;
    }

    const row = await db.prepare(`SELECT ${COLUMNS} FROM players WHERE token_digest = ?`).bind(await digest(token)).first<PlayerRow>();
    return row ? toPlayer(row) : null;
}

export async function recordProgress(db: D1Database, player: Player, progress: Scores, now = new Date()): Promise<Recorded> {
    const stamps = toInteger(progress.stamps);
    const tipsCents = toInteger(progress.tipsCents);
    if (stamps === null || tipsCents === null || !inRange(Math.max(stamps, 0), Math.max(tipsCents, 0))) {
        return { ok: false, error: 'bad_score' };
    }

    // SQLite reads every column on the right side before it writes, so the CASE compares with the stored scores.
    const row = await db
        .prepare(
            'UPDATE players SET stamps = max(stamps, ?1), tips_cents = max(tips_cents, ?2), ' +
            'submitted_at = CASE WHEN ?1 > stamps OR ?2 > tips_cents THEN ?3 ELSE submitted_at END, updated_at = ?3 ' +
            `WHERE id = ?4 RETURNING ${COLUMNS}`
        )
        .bind(stamps, tipsCents, now.toISOString(), player.id)
        .first<PlayerRow>();

    return { ok: true, player: toPlayer(row!) };
}

export async function topPlayers(db: D1Database): Promise<Entry[]> {
    const { results } = await db.prepare(`SELECT ${COLUMNS} FROM players ${RANKED} LIMIT ?`).bind(TOP).all<PlayerRow>();
    return results.map((row, index) => toEntry(toPlayer(row), index + 1));
}

export async function rankOf(db: D1Database, player: Player): Promise<number> {
    const ahead = await db
        .prepare(
            'SELECT COUNT(*) AS ahead FROM players WHERE stamps > ?1 OR (stamps = ?1 AND tips_cents > ?2) ' +
            'OR (stamps = ?1 AND tips_cents = ?2 AND (submitted_at < ?3 OR (submitted_at = ?3 AND id < ?4)))'
        )
        .bind(player.stamps, player.tipsCents, player.submittedAt, player.id)
        .first<number>('ahead');

    return (ahead ?? 0) + 1;
}

export function toEntry(player: Player, rank: number): Entry {
    return { rank, name: player.name, stamps: player.stamps, tipsCents: player.tipsCents };
}

function toPlayer(row: PlayerRow): Player {
    return { id: row.id, name: row.name, stamps: row.stamps, tipsCents: row.tips_cents, submittedAt: row.submitted_at };
}

function toInteger(value: unknown): number | null {
    if (typeof value === 'number') {
        return Number.isInteger(value) ? value : null;
    }
    return typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : null;
}

function inRange(stamps: number, tipsCents: number): boolean {
    return stamps >= 0 && stamps <= MAX_STAMPS && tipsCents >= 0 && tipsCents <= MAX_TIPS_CENTS;
}

function newToken(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
    return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_');
}

async function digest(token: string): Promise<string> {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
