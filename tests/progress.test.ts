// Checks how a finished minigame changes the save: best scores, levels, and money.
import { describe, expect, it } from 'vitest';
import {
    addPay, applyCandyShopResult, applyResult, applySideGameResult, isCandyShopResult, isMinigameResult, isSideGameResult,
    leaderboardProgress
} from '../src/state/progress.ts';
import { newSave } from '../src/state/save.ts';

describe('applyResult', () => {
    it('keeps the Scoop Stack level a shift ends at, in range', () => {
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 3 }).scoopLevel).toBe(3);
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 9 }).scoopLevel).toBe(5);
        expect(applyResult({ ...newSave(), scoopLevel: 4 }, { stopId: 'soco', passed: true, score: 1 }).scoopLevel).toBe(4);
    });

    it('records the score, win or lose', () => {
        expect(applyResult(newSave(), { stopId: 'soco', passed: true, score: 5 }).bestScores.soco).toBe(5);
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 3 }).bestScores.soco).toBe(3);
    });

    it('never lowers a best score', () => {
        const won = applyResult(newSave(), { stopId: 'gbeats', passed: true, score: 14 });
        const later = applyResult(won, { stopId: 'gbeats', passed: false, score: 2 });

        expect(later.bestScores.gbeats).toBe(14);
    });

    it('does not record a best score of 0, so quitting leaves no score behind', () => {
        const save = applyResult(newSave(), { stopId: 'soco', passed: false, score: 0 });

        expect(save.bestScores).toEqual({});
    });

    it('leaves the money alone: pay is banked by the minigame', () => {
        const save = applyResult({ ...newSave(), tips: 700 }, { stopId: 'gbeats', passed: true, score: 12 });

        expect(save.tips).toBe(700);
    });

    it('does not change the save it was given', () => {
        const save = newSave();
        applyResult(save, { stopId: 'soco', passed: true, score: 5 });

        expect(save.bestScores).toEqual({});
    });
});

describe('addPay', () => {
    it('adds a shift\'s pay to the money', () => {
        const save = addPay(addPay(newSave(), 1250), 400);

        expect(save.tips).toBe(1650);
    });

    it('does not change the save it was given, and ignores a shift with no pay', () => {
        const save = newSave();

        expect(addPay(save, 300)).not.toBe(save);
        expect(save.tips).toBe(0);
        expect(addPay(save, 0)).toBe(save);
    });
});

describe('leaderboardProgress', () => {
    it('sends the money', () => {
        expect(leaderboardProgress({ ...newSave(), tips: 1250 })).toEqual({ tipsCents: 1250 });
    });
});

describe('isMinigameResult', () => {
    it('accepts a well-formed result, with or without a Scoop Stack level', () => {
        expect(isMinigameResult({ stopId: 'soco', passed: true, score: 5 })).toBe(true);
        expect(isMinigameResult({ stopId: 'soco', passed: true, score: 5, scoopLevel: 3 })).toBe(true);
        expect(isMinigameResult({ stopId: 'soco', passed: true, score: 5, scoopLevel: 'high' })).toBe(false);
    });

    it('rejects anything else', () => {
        expect(isMinigameResult(undefined)).toBe(false);
        expect(isMinigameResult({ stopId: 'pizzaPlanet', passed: true, score: 5 })).toBe(false);
        expect(isMinigameResult({ stopId: 'soco', passed: 'yes', score: 5 })).toBe(false);
    });
});

describe('applySideGameResult', () => {
    it('keeps the best score', () => {
        const first = applySideGameResult(newSave(), { sideGameId: 'hedgeTrim', passed: true, score: 1200 });
        const later = applySideGameResult(first, { sideGameId: 'hedgeTrim', passed: false, score: 300 });

        expect(later.sideBests.hedgeTrim).toBe(1200);
    });

    it('does not record a score of 0, so quitting leaves no score behind', () => {
        const save = applySideGameResult(newSave(), { sideGameId: 'hedgeTrim', passed: false, score: 0 });

        expect(save.sideBests).toEqual({});
    });
});

describe('isSideGameResult', () => {
    it('accepts a well-formed result and rejects anything else', () => {
        expect(isSideGameResult({ sideGameId: 'hedgeTrim', passed: true, score: 900 })).toBe(true);
        expect(isSideGameResult({ sideGameId: 'croquet', passed: true, score: 900 })).toBe(false);
        expect(isSideGameResult({ stopId: 'soco', passed: true, score: 5 })).toBe(false);
        expect(isSideGameResult(undefined)).toBe(false);
    });
});

describe('applyCandyShopResult', () => {
    it('keeps the level for the next visit, and touches no score or money', () => {
        const before = newSave();
        const after = applyCandyShopResult(before, { level: 4, payCents: 5400, finished: true });

        expect(after).toEqual({ ...before, candyLevel: 4 });
    });

    it('keeps the level after a quit too, in range', () => {
        expect(applyCandyShopResult(newSave(), { level: 9, payCents: 0, finished: false }).candyLevel).toBe(6);
    });

    it('recognizes a Coco\'s result and nothing else', () => {
        expect(isCandyShopResult({ level: 2, payCents: 300, finished: true })).toBe(true);
        expect(isCandyShopResult({ stopId: 'cocos', passed: false, score: 0 })).toBe(false);
        expect(isCandyShopResult(undefined)).toBe(false);
    });
});
