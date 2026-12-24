import { faker } from '@faker-js/faker';
import { env } from 'cloudflare:workers';
import { signUp } from '../src/accounts.ts';
import { recordScores } from '../src/boards.ts';
import { PLAYER_COLUMNS, toPlayer, type Player, type PlayerRow } from '../src/players.ts';
import { digest } from '../src/tokens.ts';

export function playerName(): string {
    return faker.string.alpha({ length: 8, casing: 'upper' });
}

export function newPassword(): string {
    return faker.internet.password({ length: 12 });
}

export async function clearDatabase(): Promise<void> {
    await env.DB.exec('DELETE FROM players');
}

// A row from before accounts: a name, a leaderboard token, and no password.
export async function seedPlayer(name: string, moneyCents = 0, at = new Date()): Promise<{ player: Player; token: string }> {
    const token = faker.string.alphanumeric(32);
    const row = await env.DB
        .prepare(
            'INSERT INTO players (name, token_digest, tips_cents, submitted_at, created_at, updated_at) ' +
            `VALUES (?1, ?2, ?3, ?4, ?4, ?4) RETURNING ${PLAYER_COLUMNS}`
        )
        .bind(name, await digest(token), 0, at.toISOString())
        .first<PlayerRow>();
    await recordScores(env.DB, row!.id, { money: moneyCents }, at);

    return { player: toPlayer(row!), token };
}

export async function makeAccount(username = playerName(), password = newPassword(), now = new Date()): Promise<{ player: Player; token: string; username: string; password: string }> {
    const opened = await signUp(env.DB, { username, password }, null, now);
    if (!opened.ok) {
        throw new Error(`could not sign up ${username}: ${opened.error}`);
    }
    return { player: opened.player, token: opened.token, username: opened.player.name, password };
}
