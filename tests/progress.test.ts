// Checks how a finished minigame changes the save: best scores, levels, and money.
import { describe, expect, it } from 'vitest';
import { addShift, noJobs } from '../src/logic/unlocks.ts';
import {
    addPay, dayPay, applyCandyShopResult, applyNoodleShopResult, applyResult, applySideGameResult, applySushiBarResult, isCandyShopResult, isMinigameResult, isSideGameResult, isSushiBarResult,
    passOut, payRent, sleepUntilMorning, startOverAfterEviction
} from '../src/state/progress.ts';
import { newSave } from '../src/state/save.ts';

describe('applyResult', () => {
    it('keeps the Scoop Stack level a shift ends at, in range', () => {
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 3 }).scoopLevel).toBe(3);
        expect(applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 9 }).scoopLevel).toBe(5);
        expect(applyResult({ ...newSave(), scoopLevel: 4 }, { stopId: 'soco', passed: true, score: 1 }).scoopLevel).toBe(4);
    });

    it('keeps the good cones toward the next Scoop Stack level', () => {
        const save = applyResult(newSave(), { stopId: 'soco', passed: false, score: 0, scoopLevel: 2, scoopGood: 2 });

        expect([save.scoopLevel, save.scoopGood]).toEqual([2, 2]);
        expect(applyResult(save, { stopId: 'gbeats', passed: false, score: 4 }).scoopGood).toBe(2);
    });

    it('counts a finished Scoop Stack shift, good if it passed, but not a quit', () => {
        const passed = applyResult(newSave(), { stopId: 'soco', passed: true, finished: true, score: 7 });
        const failed = applyResult(passed, { stopId: 'soco', passed: false, finished: true, score: 2 });
        const quit = applyResult(failed, { stopId: 'soco', passed: false, score: 0 });

        expect(quit.jobs.worked).toEqual({ soco: { shifts: 2, good: 1 } });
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

describe('payRent', () => {
    const sundayNight = 9 * 1440;

    it('changes nothing while rent is not due', () => {
        const save = { ...newSave(), tips: 50_000 };

        expect(payRent(save)).toEqual({ outcome: 'notDue', save });
    });

    it('takes $200 from the money at the end of Sunday and counts the week', () => {
        const save = { ...newSave(), tips: 23_000, dayMinutes: sundayNight };

        expect(payRent(save)).toEqual({
            outcome: 'paid',
            save: { ...save, tips: 3_000, rentDueMinutes: sundayNight + 7 * 1440, weeksPaid: 1 }
        });
    });

    it('evicts a player without the rent, and leaves the save as it was', () => {
        const save = { ...newSave(), tips: 19_900, dayMinutes: sundayNight + 30 };

        expect(payRent(save)).toEqual({ outcome: 'evicted', save });
    });
});

describe('startOverAfterEviction', () => {
    it('starts a new run with no money, and keeps the character, the best scores, the levels and the jobs', () => {
        const save = {
            ...newSave('fifteen'),
            bestScores: { soco: 9 },
            sideBests: { hedgeTrim: 1200 },
            tips: 4_500,
            dayMinutes: 9 * 1440 + 5,
            rentDueMinutes: 9 * 1440,
            weeksPaid: 1,
            letterRead: true,
            jobs: addShift(noJobs(), 'soco', true),
            candyLevel: 4,
            candyPerfects: 2,
            scoopLevel: 3,
            scoopGood: 1,
            noodleLevel: 2,
            noodlePerfects: 1,
            lastPosition: { x: 5, y: 7 }
        };

        expect(startOverAfterEviction(save)).toEqual({
            ...newSave('fifteen'),
            bestScores: { soco: 9 },
            sideBests: { hedgeTrim: 1200 },
            jobs: addShift(noJobs(), 'soco', true),
            candyLevel: 4,
            candyPerfects: 2,
            scoopLevel: 3,
            scoopGood: 1,
            noodleLevel: 2,
            noodlePerfects: 1
        });
    });
});

describe('addPay', () => {
    it('adds a shift\'s pay to the money', () => {
        const save = addPay(addPay(newSave(), 'ScoopStack', 1250), 'CandyShop', 400);

        expect(save.tips).toBe(1650);
        expect(dayPay(save)).toBe(1650);
    });

    it('does not change the save it was given, and ignores a shift with no pay', () => {
        const save = newSave();

        expect(addPay(save, 'CandyShop', 300)).not.toBe(save);
        expect(save.tips).toBe(0);
        expect(addPay(save, 'CandyShop', 0)).toBe(save);
    });
});

describe('the end of the day', () => {
    const late = { ...newSave(), dayMinutes: 23 * 60, tips: 5000, today: { ScoopStack: { shifts: 2, payCents: 2000 } } };

    it('wakes the player up at 9:00 AM with all their money, and starts counting the day\'s pay again', () => {
        expect(sleepUntilMorning(late)).toEqual({ ...late, dayMinutes: 33 * 60, today: {} });
    });

    it('takes a quarter of the day\'s pay when the player passes out', () => {
        const { save, lostCents } = passOut(late);

        expect(lostCents).toBe(500);
        expect(save).toMatchObject({ tips: 4500, dayMinutes: 33 * 60, today: {} });
        expect(passOut({ ...late, today: {} }).lostCents).toBe(0);
    });
});

describe('records', () => {
    it('keep the most money at one time and the best shift of each game', () => {
        const rich = addPay(addPay({ ...newSave(), tips: 1000 }, 'ScoopStack', 2400), 'ScoopStack', 900);
        const after = addPay({ ...rich, tips: 0 }, 'CandyShop', 500);

        expect(after.records).toEqual({ moneyCents: 4300, days: 0, shiftPay: { ScoopStack: 2400, CandyShop: 500 } });
        expect(startOverAfterEviction(after).records).toEqual(after.records);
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
        const first = applySideGameResult(newSave(), { sideGameId: 'hedgeTrim', passed: true, score: 1200, payCents: 0 });
        const later = applySideGameResult(first, { sideGameId: 'hedgeTrim', passed: false, score: 300, payCents: 0 });

        expect(later.sideBests.hedgeTrim).toBe(1200);
    });

    it('does not record a score of 0, so quitting leaves no score behind', () => {
        const save = applySideGameResult(newSave(), { sideGameId: 'hedgeTrim', passed: false, score: 0, payCents: 0 });

        expect(save.sideBests).toEqual({});
    });

    it('keeps the Burst Pipe level for the next visit, through a quit and an eviction', () => {
        const won = applySideGameResult(newSave(), { sideGameId: 'pipeBurst', passed: true, score: 900, payCents: 1000, pipeLevel: 2 });
        const quit = applySideGameResult(won, { sideGameId: 'pipeBurst', passed: false, score: 0, payCents: 0 });

        expect([won.pipeLevel, quit.pipeLevel, startOverAfterEviction(quit).pipeLevel]).toEqual([2, 2, 2]);

        const packed = applySideGameResult(quit, { sideGameId: 'packTruck', passed: true, score: 900, payCents: 1000, packLevel: 3 });
        expect([packed.packLevel, packed.pipeLevel, startOverAfterEviction(packed).packLevel]).toEqual([3, 2, 3]);
    });
});

describe('isSideGameResult', () => {
    it('accepts a well-formed result and rejects anything else', () => {
        expect(isSideGameResult({ sideGameId: 'hedgeTrim', passed: true, score: 900, payCents: 0 })).toBe(true);
        expect(isSideGameResult({ sideGameId: 'croquet', passed: true, score: 900 })).toBe(false);
        expect(isSideGameResult({ stopId: 'soco', passed: true, score: 5 })).toBe(false);
        expect(isSideGameResult(undefined)).toBe(false);
    });
});

describe('applyNoodleShopResult', () => {
    it('keeps the Steam level and the perfect bowls toward the next one', () => {
        const before = newSave();

        expect(applyNoodleShopResult(before, { level: 3, perfects: 2, payCents: 1700, finished: true, good: true }))
            .toEqual({ ...before, noodleLevel: 3, noodlePerfects: 2, jobs: addShift(before.jobs, 'steam', true) });
    });
});

describe('applyCandyShopResult', () => {
    it('keeps the level for the next visit, and touches no score or money', () => {
        const before = newSave();
        const after = applyCandyShopResult(before, { level: 4, perfects: 3, payCents: 5400, finished: true, good: false });

        expect(after).toEqual({ ...before, candyLevel: 4, candyPerfects: 3, jobs: addShift(before.jobs, 'cocos', false) });
    });

    it('keeps the level after a quit too, in range', () => {
        const save = applyCandyShopResult(newSave(), { level: 9, perfects: 0, payCents: 0, finished: false, good: false });

        expect(save.candyLevel).toBe(6);
        expect(save.jobs, 'a quit is not a shift worked').toEqual(noJobs());
    });

    it('recognizes a Coco\'s result and nothing else', () => {
        expect(isCandyShopResult({ level: 2, perfects: 1, payCents: 300, finished: true, good: true })).toBe(true);
        expect(isCandyShopResult({ stopId: 'cocos', passed: false, score: 0 })).toBe(false);
        expect(isCandyShopResult(undefined)).toBe(false);
    });
});

describe('applySushiBarResult', () => {
    const result = { level: 3, perfects: 4, payCents: 4500, finished: true };

    it('keeps the level and the perfect rolls, and counts a shift only when it was finished', () => {
        const before = newSave();
        expect(applySushiBarResult(before, result))
            .toEqual({ ...before, sushiLevel: 3, sushiPerfects: 4, jobs: addShift(before.jobs, 'bizen', true) });
        expect(applySushiBarResult(before, { ...result, finished: false }).jobs).toEqual(before.jobs);
    });

    it('knows its own result', () => {
        expect(isSushiBarResult(result)).toBe(true);
        expect(isSushiBarResult({ ...result, level: 'x' })).toBe(false);
    });
});

describe('a shift at GB Eats', () => {
    it('counts as good only when it was played to the end with enough tipped plates', () => {
        const shift = { stopId: 'gbeats', score: 9 } as const;
        const good = applyResult(newSave(), { ...shift, passed: true, finished: true });
        expect(good.jobs.worked.gbeats).toEqual({ shifts: 1, good: 1 });
        expect(applyResult(good, { ...shift, passed: false, finished: true }).jobs.worked.gbeats).toEqual({ shifts: 2, good: 1 });
        expect(applyResult(good, { ...shift, passed: false, finished: false }).jobs).toEqual(good.jobs);
    });
});
