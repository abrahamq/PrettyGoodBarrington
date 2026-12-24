// Checks the leaderboards: which scores a save has, a new score put in its place, and what counts as a record.
import { describe, expect, it } from 'vitest';
import { BOARDS } from '../src/data/leaderboards.ts';
import { placeText, scoreText, withMyScore, type Board } from '../src/logic/leaderboard.ts';
import { isRecord, scoresOf } from '../src/state/records.ts';
import { newSave } from '../src/state/save.ts';
import serverBoards from '../worker/src/boards.ts?raw';

const entry = (rank: number, name: string, value: number) => ({ rank, name, value });
const FULL: Board = { top: [900, 700, 700, 500, 300].map((value, i) => entry(i + 1, `P${i + 1}`, value)), you: null };

describe('BOARDS', () => {
    it('go from money, through the games, to the longest game, with the same ids as the server', () => {
        expect(BOARDS[0].id).toBe('money');
        expect(BOARDS.at(-1)?.id).toBe('days');
        const limits = serverBoards.slice(serverBoards.indexOf('BOARD_LIMITS'), serverBoards.indexOf('};'));
        expect([...limits.matchAll(/^ {4}(\w+):/gm)].map(([, id]) => id)).toEqual(BOARDS.map((board) => board.id));
    });
});

describe('scoresOf', () => {
    it('reads each score from its place in the save, and leaves out the empty ones', () => {
        const save = {
            ...newSave(), tips: 5000, dayMinutes: 5 * 1440 + 600, bestScores: { mahaiwe: 81_000, soco: 9 }, sideBests: { hedgeTrim: 1200 },
            records: { moneyCents: 31_000, days: 2, shiftPay: { BreakfastRush: 2400 } }
        };

        expect(scoresOf(save)).toEqual({ money: 31_000, gbeats: 2400, mahaiwe: 81_000, bush: 1200, days: 3 });
        expect(scoresOf(newSave())).toEqual({});
    });
});

describe('withMyScore', () => {
    it('puts a new best in its place, under its ties, and pushes the last one off', () => {
        const board = withMyScore(FULL, 'ME', 700);

        expect(board.top.map(({ name }) => name)).toEqual(['P1', 'P2', 'P3', 'ME', 'P4']);
        expect(board.you).toEqual(entry(4, 'ME', 700));
    });

    it('moves the player up from their old place', () => {
        const board = withMyScore({ ...FULL, you: FULL.top[3] }, 'P4', 1000);

        expect(board.top.map(({ rank, name }) => [rank, name])).toEqual([[1, 'P4'], [2, 'P1'], [3, 'P2'], [4, 'P3'], [5, 'P5']]);
    });

    it('changes nothing for a score the server already has, or no score', () => {
        expect(withMyScore({ ...FULL, you: FULL.top[0] }, 'P1', 900).top).toEqual(FULL.top);
        expect(withMyScore(FULL, 'ME', 0)).toBe(FULL);
        expect(withMyScore(FULL, 'ME', 200)).toEqual(FULL);
    });
});

describe('texts', () => {
    it('writes a score in its unit', () => {
        expect([scoreText(1250, 'dollars'), scoreText(1, 'days'), scoreText(14, 'days'), scoreText(855, 'points')]).toEqual(['$12.50', '1 DAY', '14 DAYS', '855']);
    });

    it('says where the player is', () => {
        expect(placeText({ ...FULL, you: entry(2, 'ME', 700) }, 'dollars', 700)).toBe('YOU ARE #2');
        expect(placeText({ ...FULL, you: entry(8, 'ME', 200) }, 'dollars', 200)).toBe('YOU ARE #8: $2.00');
        expect(placeText(FULL, 'dollars', 200)).toBe('YOUR BEST: $2.00');
        expect(placeText(FULL, 'dollars', 0)).toBe('NO SCORE HERE YET');
    });
});

describe('isRecord', () => {
    it('is only a score over everyone, the player included, and never a guess when the server did not answer', () => {
        expect(isRecord({ ownBest: 0, worldBest: 500 }, 501)).toBe(true);
        expect(isRecord({ ownBest: 0, worldBest: 500 }, 500)).toBe(false);
        expect(isRecord({ ownBest: 600, worldBest: 500 }, 600)).toBe(false);
        expect(isRecord({ ownBest: 0, worldBest: null }, 9999)).toBe(false);
    });
});
