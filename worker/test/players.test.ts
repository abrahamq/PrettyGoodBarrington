import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { rankOf, recordProgress, topPlayers, type Player } from '../src/players.ts';
import { clearDatabase, playerName, seedPlayer } from './helpers.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): Date {
    return new Date(Date.now() - days * DAY_MS);
}

async function make(name: string, tipsCents = 0, at = new Date()): Promise<Player> {
    return (await seedPlayer(name, tipsCents, at)).player;
}

beforeEach(clearDatabase);

describe('ranking', () => {
    it('ranks by money, then whoever got there first', async () => {
        const early = await make('EARLY', 500, daysAgo(2));
        const late = await make('LATE', 500, daysAgo(1));
        const rich = await make('RICH', 900);

        expect((await topPlayers(env.DB)).map((entry) => entry.name)).toEqual(['RICH', 'EARLY', 'LATE']);
        expect(await Promise.all([rich, early, late].map((player) => rankOf(env.DB, player)))).toEqual([1, 2, 3]);
    });

    it('breaks a full tie by who joined first', async () => {
        const at = daysAgo(1);
        const first = await make(playerName(), 100, at);
        const second = await make(playerName(), 100, at);

        expect(await rankOf(env.DB, first)).toBe(1);
        expect(await rankOf(env.DB, second)).toBe(2);
    });

    it('lists only the top ten, as entries with ranks', async () => {
        for (let i = 0; i < 12; i++) {
            await make(`P${String(i).padStart(2, '0')}`, i * 100);
        }

        const top = await topPlayers(env.DB);

        expect(top).toHaveLength(10);
        expect(top[0]).toEqual({ rank: 1, name: 'P11', tipsCents: 1100 });
        expect(top.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });
});

describe('recordProgress', () => {
    it('never lowers a score, and keeps the time when nothing improves', async () => {
        const player = await make(playerName(), 500, daysAgo(2));

        const result = await recordProgress(env.DB, player, { tipsCents: 100 });

        expect(result).toMatchObject({ ok: true, player: { tipsCents: 500, submittedAt: player.submittedAt } });
    });

    it('raises the score, and moves the time when it improves', async () => {
        const player = await make(playerName(), 500, daysAgo(2));

        const result = await recordProgress(env.DB, player, { tipsCents: 900 });

        expect(result).toMatchObject({ ok: true, player: { tipsCents: 900 } });
        expect(result.ok && result.player.submittedAt > player.submittedAt).toBe(true);
    });

    it.each([
        { tipsCents: undefined },
        { tipsCents: 'lots' },
        { tipsCents: 12.5 },
        { tipsCents: 100_001 }
    ])('refuses the progress %j and keeps the row', async (progress) => {
        const player = await make(playerName(), 500);

        expect(await recordProgress(env.DB, player, progress)).toEqual({ ok: false, error: 'bad_score' });
        const top = await topPlayers(env.DB);
        expect(top[0]).toMatchObject({ tipsCents: 500 });
    });
});
