// Checks how a finished minigame changes the save: stamps, best scores, and the stamp count.
import { describe, expect, it } from 'vitest';
import {
    applyCandyShopResult, applyResult, applySideGameResult, isCandyShopResult, isMinigameResult, isSideGameResult,
    leaderboardProgress, stampCount
} from '../src/state/progress.ts';
import { newSave } from '../src/state/save.ts';

describe('applyResult', () => {
    it('keeps the Scoop Stack level a shift ends at, in range', () => {
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 3 }).scoopLevel).toBe(3);
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 9 }).scoopLevel).toBe(5);
        expect(applyResult({ ...newSave(), scoopLevel: 4 }, { stopId: 'soco', passed: true, score: 1 }).scoopLevel).toBe(4);
    });

    it('stamps the passport and records the score on a win', () => {
        const save = applyResult(newSave(), { stopId: 'soco', passed: true, score: 5 });

        expect(save.stamps.soco).toBe(true);
        expect(save.bestScores.soco).toBe(5);
    });

    it('does not stamp on a loss, but still keeps the best score', () => {
        const save = applyResult(newSave(), { stopId: 'soco', passed: false, score: 3 });

        expect(save.stamps.soco).toBe(false);
        expect(save.bestScores.soco).toBe(3);
    });

    it('never removes a stamp or lowers a best score', () => {
        const won = applyResult(newSave(), { stopId: 'gbeats', passed: true, score: 14 });
        const later = applyResult(won, { stopId: 'gbeats', passed: false, score: 2 });

        expect(later.stamps.gbeats).toBe(true);
        expect(later.bestScores.gbeats).toBe(14);
    });

    it('does not record a best score of 0, so quitting leaves no score behind', () => {
        const save = applyResult(newSave(), { stopId: 'soco', passed: false, score: 0 });

        expect(save.bestScores).toEqual({});
    });

    it('adds the tips from a round to the saved total, win or lose', () => {
        const first = applyResult(newSave(), { stopId: 'gbeats', passed: true, score: 1250, tips: 1250 });
        const second = applyResult(first, { stopId: 'gbeats', passed: false, score: 400, tips: 400 });

        expect(second.tips).toBe(1650);
    });

    it('does not change the save it was given', () => {
        const save = newSave();
        applyResult(save, { stopId: 'soco', passed: true, score: 5 });

        expect(save.stamps.soco).toBe(false);
        expect(save.bestScores).toEqual({});
    });
});

describe('stampCount', () => {
    it('counts the stamped stops', () => {
        const save = newSave();
        save.stamps.soco = true;
        save.stamps.mahaiwe = true;

        expect(stampCount(save)).toBe(2);
    });
});

describe('leaderboardProgress', () => {
    it('sends the stamp count and the tips total', () => {
        const save = newSave();
        save.stamps.soco = true;
        save.tips = 1250;

        expect(leaderboardProgress(save)).toEqual({ stamps: 1, tipsCents: 1250 });
    });
});

describe('isMinigameResult', () => {
    it('accepts a well-formed result, with or without tips', () => {
        expect(isMinigameResult({ stopId: 'soco', passed: true, score: 5 })).toBe(true);
        expect(isMinigameResult({ stopId: 'gbeats', passed: true, score: 5, tips: 500 })).toBe(true);
        expect(isMinigameResult({ stopId: 'gbeats', passed: true, score: 5, tips: 'lots' })).toBe(false);
    });

    it('rejects anything else', () => {
        expect(isMinigameResult(undefined)).toBe(false);
        expect(isMinigameResult({ stopId: 'pizzaPlanet', passed: true, score: 5 })).toBe(false);
        expect(isMinigameResult({ stopId: 'soco', passed: 'yes', score: 5 })).toBe(false);
    });
});

describe('applySideGameResult', () => {
    it('keeps the best score and never stamps the passport', () => {
        const first = applySideGameResult(newSave(), { sideGameId: 'hedgeTrim', passed: true, score: 1200 });
        const later = applySideGameResult(first, { sideGameId: 'hedgeTrim', passed: false, score: 300 });

        expect(later.sideBests.hedgeTrim).toBe(1200);
        expect(stampCount(later)).toBe(0);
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
    it('keeps the level for the next visit, and touches no stamp, score, or tips', () => {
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
