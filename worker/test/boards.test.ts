import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { allBoards, recordScores } from '../src/boards.ts';
import { clearDatabase, playerName, seedPlayer } from './helpers.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): Date {
    return new Date(Date.now() - days * DAY_MS);
}

async function make(name = playerName()): Promise<number> {
    return (await seedPlayer(name)).player.id;
}

beforeEach(clearDatabase);

describe('allBoards', () => {
    it('ranks by score, then whoever got there first', async () => {
        const [late, early, rich] = [await make('LATE'), await make('EARLY'), await make('RICH')];
        await recordScores(env.DB, late, { soco: 500 }, daysAgo(1));
        await recordScores(env.DB, early, { soco: 500 }, daysAgo(2));
        await recordScores(env.DB, rich, { soco: 900 });

        const { soco } = await allBoards(env.DB, late);

        expect(soco.top.map((entry) => entry.name)).toEqual(['RICH', 'EARLY', 'LATE']);
        expect(soco.you).toEqual({ rank: 3, name: 'LATE', value: 500 });
    });

    it('gives your rank when you are below the top five', async () => {
        const ids = [];
        for (let i = 0; i < 8; i++) {
            ids.push(await make());
            await recordScores(env.DB, ids[i], { days: 20 - i });
        }

        const { days } = await allBoards(env.DB, ids[7]);

        expect(days.top.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5]);
        expect(days.you).toMatchObject({ rank: 8, value: 13 });
    });
});

describe('recordScores', () => {
    it('only goes up, and keeps the time of a score that is not beaten', async () => {
        const [first, second] = [await make('FIRST'), await make('SECOND')];
        await recordScores(env.DB, first, { bizen: 700 }, daysAgo(3));
        await recordScores(env.DB, second, { bizen: 700 }, daysAgo(2));
        await recordScores(env.DB, first, { bizen: 700 });
        await recordScores(env.DB, first, { bizen: 100 });

        expect((await allBoards(env.DB, null)).bizen.top.map(({ name, value }) => [name, value])).toEqual([['FIRST', 700], ['SECOND', 700]]);
    });

    it('leaves out boards it does not know and values that make no sense, and keeps the rest', async () => {
        const id = await make();

        await recordScores(env.DB, id, { nope: 5, toString: 5, soco: 12.5, cocos: 'lots', steam: -1, baba: 10_000_001, days: 7 });
        await recordScores(env.DB, id, null);

        const boards = await allBoards(env.DB, id);
        expect(Object.entries(boards).filter(([, board]) => board.you).map(([name]) => name)).toEqual(['days']);
    });
});
