import { faker } from '@faker-js/faker';
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { findByToken, issuePlayer, rankOf, recordProgress, topPlayers, type Player } from '../src/players.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

function playerName(): string {
    return faker.string.alpha({ length: 8, casing: 'upper' });
}

function daysAgo(days: number): Date {
    return new Date(Date.now() - days * DAY_MS);
}

async function make(name: string, stamps = 0, tipsCents = 0, at = new Date()): Promise<Player> {
    const issued = await issuePlayer(env.DB, { name, stamps, tipsCents }, at);
    if (!issued.ok) {
        throw new Error(`could not make ${name}: ${issued.error}`);
    }
    return issued.player;
}

beforeEach(async () => {
    await env.DB.exec('DELETE FROM players');
});

describe('issuePlayer', () => {
    it('stores the tidied name and returns a token', async () => {
        const issued = await issuePlayer(env.DB, { name: '  abe   q ', stamps: 2, tipsCents: 1250 });

        expect(issued).toMatchObject({ ok: true, player: { name: 'ABE Q', stamps: 2, tipsCents: 1250 } });
        expect(issued.ok && issued.token.length).toBeGreaterThanOrEqual(32);
    });

    it('rejects a name that is already taken, in any case', async () => {
        const name = playerName();
        await make(name);

        expect(await issuePlayer(env.DB, { name: name.toLowerCase(), stamps: 0, tipsCents: 0 })).toEqual({ ok: false, error: 'name_taken' });
    });

    it('reports a taken name before a bad score', async () => {
        const name = playerName();
        await make(name);

        expect(await issuePlayer(env.DB, { name, stamps: 99, tipsCents: 0 })).toEqual({ ok: false, error: 'name_taken' });
    });

    it.each([
        ['A!', 'name_invalid'],
        ['SHITHEAD', 'name_not_allowed']
    ])('rejects the name %j with %s', async (name, error) => {
        expect(await issuePlayer(env.DB, { name, stamps: 0, tipsCents: 0 })).toEqual({ ok: false, error });
    });

    it.each([
        { stamps: 9, tipsCents: 0 },
        { stamps: 0, tipsCents: 100_001 },
        { stamps: -1, tipsCents: 0 },
        { stamps: 1.5, tipsCents: 0 },
        { stamps: undefined, tipsCents: 0 },
        { stamps: 'many', tipsCents: 0 }
    ])('rejects the score %j', async (score) => {
        expect(await issuePlayer(env.DB, { name: playerName(), ...score })).toEqual({ ok: false, error: 'bad_score' });
    });

    it('accepts the highest allowed score', async () => {
        const issued = await issuePlayer(env.DB, { name: playerName(), stamps: 8, tipsCents: 100_000 });

        expect(issued).toMatchObject({ ok: true, player: { stamps: 8, tipsCents: 100_000 } });
    });
});

describe('findByToken', () => {
    it('finds the player by the token, and stores only its digest', async () => {
        const name = playerName();
        const issued = await issuePlayer(env.DB, { name, stamps: 1, tipsCents: 0 });
        const token = issued.ok ? issued.token : '';

        expect(await findByToken(env.DB, token)).toMatchObject({ name });
        const row = await env.DB.prepare('SELECT token_digest FROM players WHERE name = ?').bind(name).first<{ token_digest: string }>();
        expect(row?.token_digest).toMatch(/^[0-9a-f]{64}$/);
        expect(row?.token_digest).not.toBe(token);
    });

    it('finds nobody for an unknown or missing token', async () => {
        await make(playerName());

        expect(await findByToken(env.DB, faker.string.alphanumeric(32))).toBeNull();
        expect(await findByToken(env.DB, null)).toBeNull();
        expect(await findByToken(env.DB, '')).toBeNull();
    });
});

describe('ranking', () => {
    it('ranks by stamps, then tips, then whoever got there first', async () => {
        const early = await make('EARLY', 2, 500, daysAgo(2));
        const late = await make('LATE', 2, 500, daysAgo(1));
        const rich = await make('RICH', 2, 900);
        const leader = await make('LEADER', 3, 0);

        expect((await topPlayers(env.DB)).map((entry) => entry.name)).toEqual(['LEADER', 'RICH', 'EARLY', 'LATE']);
        expect(await Promise.all([leader, rich, early, late].map((player) => rankOf(env.DB, player)))).toEqual([1, 2, 3, 4]);
    });

    it('breaks a full tie by who joined first', async () => {
        const at = daysAgo(1);
        const first = await make(playerName(), 1, 100, at);
        const second = await make(playerName(), 1, 100, at);

        expect(await rankOf(env.DB, first)).toBe(1);
        expect(await rankOf(env.DB, second)).toBe(2);
    });

    it('lists only the top ten, as entries with ranks', async () => {
        for (let i = 0; i < 12; i++) {
            await make(`P${String(i).padStart(2, '0')}`, i % 9, i * 100);
        }

        const top = await topPlayers(env.DB);

        expect(top).toHaveLength(10);
        expect(top[0]).toEqual({ rank: 1, name: 'P08', stamps: 8, tipsCents: 800 });
        expect(top.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });
});

describe('recordProgress', () => {
    it('never lowers a score, and keeps the time when nothing improves', async () => {
        const player = await make(playerName(), 2, 500, daysAgo(2));

        const result = await recordProgress(env.DB, player, { stamps: 1, tipsCents: 100 });

        expect(result).toMatchObject({ ok: true, player: { stamps: 2, tipsCents: 500, submittedAt: player.submittedAt } });
    });

    it('raises each score on its own, and moves the time when one improves', async () => {
        const player = await make(playerName(), 2, 500, daysAgo(2));

        const result = await recordProgress(env.DB, player, { stamps: 3, tipsCents: 100 });

        expect(result).toMatchObject({ ok: true, player: { stamps: 3, tipsCents: 500 } });
        expect(result.ok && result.player.submittedAt > player.submittedAt).toBe(true);
    });

    it.each([
        { stamps: undefined, tipsCents: 0 },
        { stamps: 0, tipsCents: 'lots' },
        { stamps: 99, tipsCents: 0 },
        { stamps: 0, tipsCents: 100_001 }
    ])('refuses the progress %j and keeps the row', async (progress) => {
        const player = await make(playerName(), 2, 500);

        expect(await recordProgress(env.DB, player, progress)).toEqual({ ok: false, error: 'bad_score' });
        const top = await topPlayers(env.DB);
        expect(top[0]).toMatchObject({ stamps: 2, tipsCents: 500 });
    });
});
