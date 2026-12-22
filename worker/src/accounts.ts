import { nameProblem, tidyName, type NameProblem } from './names.ts';
import { hashPassword, isValidPassword, passwordMatches, spendHashTime } from './passwords.ts';
import { PLAYER_COLUMNS, toPlayer, type Player, type PlayerRow } from './players.ts';
import { digest, newToken } from './tokens.ts';

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_TOKEN_BYTES = 32;

export type SignUpError = NameProblem | 'name_taken' | 'password_invalid';
export type LogInError = 'bad_login' | 'too_many_tries';

export type Opened<E> = { ok: true; token: string; player: Player } | { ok: false; error: E };

export interface Credentials {
    username: unknown;
    password: unknown;
}

interface LoginRow extends PlayerRow {
    password_salt: string | null;
    password_digest: string | null;
    password_iterations: number | null;
    locked_until: string | null;
}

// A device that holds a leaderboard token from before accounts can put a password on that row.
export async function signUp(db: D1Database, input: Credentials, legacyToken: string | null, now = new Date()): Promise<Opened<SignUpError>> {
    const name = tidyName(input.username);
    const problem = nameProblem(name);
    if (problem) {
        return { ok: false, error: problem };
    }
    if (!isValidPassword(input.password)) {
        return { ok: false, error: 'password_invalid' };
    }

    const stored = await hashPassword(input.password);
    const at = now.toISOString();
    const unusedToken = await digest(newToken(SESSION_TOKEN_BYTES));

    if (legacyToken) {
        const claimed = await db
            .prepare(
                'UPDATE players SET password_salt = ?1, password_digest = ?2, password_iterations = ?3, token_digest = ?4, updated_at = ?5 ' +
                `WHERE token_digest = ?6 AND name = ?7 AND password_digest IS NULL RETURNING ${PLAYER_COLUMNS}`
            )
            .bind(stored.salt, stored.digest, stored.iterations, unusedToken, at, await digest(legacyToken), name)
            .first<PlayerRow>();
        if (claimed) {
            return open(db, toPlayer(claimed), now);
        }
    }

    try {
        const row = await db
            .prepare(
                'INSERT INTO players (name, token_digest, password_salt, password_digest, password_iterations, submitted_at, created_at, updated_at) ' +
                `VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?6) RETURNING ${PLAYER_COLUMNS}`
            )
            .bind(name, unusedToken, stored.salt, stored.digest, stored.iterations, at)
            .first<PlayerRow>();

        return open(db, toPlayer(row!), now);
    } catch (error) {
        if (String(error).includes('UNIQUE constraint failed: players.name')) {
            return { ok: false, error: 'name_taken' };
        }
        throw error;
    }
}

export async function logIn(db: D1Database, input: Credentials, now = new Date()): Promise<Opened<LogInError>> {
    const password = typeof input.password === 'string' ? input.password : '';
    const row = await db
        .prepare(`SELECT ${PLAYER_COLUMNS}, password_salt, password_digest, password_iterations, locked_until FROM players WHERE name = ?`)
        .bind(tidyName(input.username))
        .first<LoginRow>();

    if (!row || !row.password_salt || !row.password_digest || !row.password_iterations) {
        await spendHashTime(password);
        return { ok: false, error: 'bad_login' };
    }
    if (!(await reserveTry(db, row.id, now))) {
        return { ok: false, error: 'too_many_tries' };
    }

    // The hash runs for every password, also one of a wrong length, so the time does not show which names have accounts.
    const stored = { salt: row.password_salt, digest: row.password_digest, iterations: row.password_iterations };
    const matches = await passwordMatches(password, stored);
    if (!matches || !isValidPassword(password)) {
        return { ok: false, error: 'bad_login' };
    }

    await db.prepare('UPDATE players SET failed_logins = 0, locked_until = NULL WHERE id = ?').bind(row.id).run();
    await db.prepare('DELETE FROM sessions WHERE player_id = ?1 AND expires_at <= ?2').bind(row.id, now.toISOString()).run();
    return open(db, toPlayer(row), now);
}

export async function findBySession(db: D1Database, token: string | null, now = new Date()): Promise<Player | null> {
    if (!token) {
        return null;
    }

    const row = await db
        .prepare(
            `SELECT ${PLAYER_COLUMNS.split(', ').map((column) => `players.${column}`).join(', ')} FROM sessions ` +
            'JOIN players ON players.id = sessions.player_id WHERE sessions.token_digest = ?1 AND sessions.expires_at > ?2'
        )
        .bind(await digest(token), now.toISOString())
        .first<PlayerRow>();

    return row ? toPlayer(row) : null;
}

export async function logOut(db: D1Database, token: string | null): Promise<void> {
    if (token) {
        await db.prepare('DELETE FROM sessions WHERE token_digest = ?').bind(await digest(token)).run();
    }
}

async function open<E>(db: D1Database, player: Player, now: Date): Promise<Opened<E>> {
    const token = newToken(SESSION_TOKEN_BYTES);
    await db
        .prepare('INSERT INTO sessions (player_id, token_digest, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
        .bind(player.id, await digest(token), now.toISOString(), new Date(now.getTime() + SESSION_MS).toISOString())
        .run();

    return { ok: true, token, player };
}

// Counts the try before the password is checked, in one statement, so tries that arrive together cannot all
// get past the limit. The try that reaches the limit is still checked, and it starts the lock for the ones after it.
// A good login sets the count back to 0 and ends the lock.
async function reserveTry(db: D1Database, playerId: number, now: Date): Promise<boolean> {
    const reserved = await db
        .prepare(
            'UPDATE players SET locked_until = CASE WHEN failed_logins + 1 >= ?1 THEN ?2 ELSE NULL END, ' +
            'failed_logins = CASE WHEN failed_logins + 1 >= ?1 THEN 0 ELSE failed_logins + 1 END ' +
            'WHERE id = ?3 AND (locked_until IS NULL OR locked_until <= ?4) RETURNING id'
        )
        .bind(MAX_FAILED_LOGINS, new Date(now.getTime() + LOCK_MS).toISOString(), playerId, now.toISOString())
        .first();

    return reserved !== null;
}
