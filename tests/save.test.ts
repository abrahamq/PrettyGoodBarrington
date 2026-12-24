// Checks saving, loading, and resetting the player's progress.
import { describe, expect, it } from 'vitest';
import { addShift, everyJob, markHired, noJobs } from '../src/logic/unlocks.ts';
import { SAVE_KEY, hasSave, loadSave, newSave, resetSave, writeSave } from '../src/state/save.ts';
import { SETTINGS_KEY } from '../src/state/settings.ts';
import { memoryStore } from './helpers/memoryStore.ts';

describe('newSave', () => {
    it('starts as the 11-year-old with no scores, no money, on Monday at 9:00 AM, at the map start point', () => {
        expect(newSave()).toEqual({
            version: 1,
            character: 'eleven',
            bestScores: {},
            sideBests: {},
            records: { moneyCents: 0, days: 0, shiftPay: {} },
            tips: 0,
            dayMinutes: 2 * 1440 + 540,
            rentDueMinutes: 9 * 1440,
            weeksPaid: 0,
            letterRead: false,
            riseLetterRead: false,
            today: {},
            toldSleepy: false,
            handymanBill: null,
            handymanPaid: false,
            candyLevel: 1,
            candyPerfects: 0,
            scoopLevel: 1,
            scoopGood: 0,
            noodleLevel: 1,
            noodlePerfects: 0,
            sushiLevel: 1,
            sushiPerfects: 0,
            breakfastLevel: 1,
            breakfastTips: 0,
            pizzaLevel: 1,
            pizzaDelivered: 0,
            pipeLevel: 1,
            packLevel: 1,
            jobs: { worked: {}, hired: [] },
            lastPosition: null
        });
    });

    it('starts as the boy picked on Character Select', () => {
        expect(newSave('five').character).toBe('five');
    });
});

describe('writeSave and loadSave', () => {
    it('keeps the records, and drops broken ones', () => {
        const store = memoryStore();
        const saved = { ...newSave(), records: { moneyCents: 31_000, days: 21, shiftPay: { ScoopStack: 2400 } } };
        writeSave(saved, store);
        expect(loadSave(store)).toEqual(saved);

        store.data.set(SAVE_KEY, JSON.stringify({ ...saved, records: { moneyCents: 'lots', days: 3, shiftPay: { ScoopStack: -4, Nope: 5 } } }));
        expect(loadSave(store)?.records).toEqual({ moneyCents: 0, days: 3, shiftPay: {} });
    });

    it('keeps every game\'s level progress, starts an older save at 0, and holds broken values in range', () => {
        const store = memoryStore();
        const saved = { ...newSave(), scoopGood: 2, noodleLevel: 4, noodlePerfects: 1 };
        writeSave(saved, store);
        expect(loadSave(store)).toEqual(saved);

        const { scoopGood: _good, noodleLevel: _level, noodlePerfects: _perfects, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));
        expect(loadSave(store)).toEqual(newSave());

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), scoopGood: 9, noodleLevel: 9, noodlePerfects: 9, sushiLevel: 9, sushiPerfects: 9 }));
        expect(loadSave(store)).toMatchObject({ scoopGood: 2, noodleLevel: 6, noodlePerfects: 2, sushiLevel: 5, sushiPerfects: 5 });
    });

    it('keeps the shifts worked, opens every shop for a save from before shops could be locked, and drops broken values', () => {
        const store = memoryStore();
        const saved = { ...newSave(), jobs: markHired(addShift(noJobs(), 'soco', true), 'cocos') };
        writeSave(saved, store);
        expect(loadSave(store)).toEqual(saved);

        const { jobs: _jobs, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));
        expect(loadSave(store)?.jobs).toEqual(everyJob());

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), jobs: { worked: { soco: 3, bank: { shifts: 1, good: 1 } }, hired: ['bank'] } }));
        expect(loadSave(store)?.jobs).toEqual(noJobs());
    });

    it('keeps the handyman\'s bill until it is paid, and drops a broken one', () => {
        const store = memoryStore();
        const saved = { ...newSave(), handymanBill: { earnedCents: 2500, feeCents: 625 } };
        writeSave(saved, store);
        expect(loadSave(store)).toEqual(saved);

        store.data.set(SAVE_KEY, JSON.stringify({ ...saved, handymanBill: { earnedCents: 'lots', feeCents: -5 } }));
        expect(loadSave(store)?.handymanBill).toBeNull();
    });

    it('has no save in empty storage', () => {
        const store = memoryStore();

        expect(hasSave(store)).toBe(false);
        expect(loadSave(store)).toBeNull();
    });

    it('loads back exactly what was written', () => {
        const store = memoryStore();
        const save = newSave();
        save.bestScores.soco = 5;
        save.sideBests.hedgeTrim = 1234;
        save.tips = 12;
        save.dayMinutes = 900;
        save.today = { CandyShop: { shifts: 1, payCents: 700 } };
        save.toldSleepy = true;
        save.lastPosition = { x: 48, y: 96 };
        save.character = 'fifteen';

        expect(writeSave(save, store)).toBe(true);
        expect(loadSave(store)).toEqual(save);
        expect(hasSave(store)).toBe(true);
    });

    it('stores JSON under the msq-save key', () => {
        const store = memoryStore();
        writeSave(newSave(), store);

        expect(JSON.parse(store.data.get(SAVE_KEY) ?? '')).toMatchObject({ version: 1 });
    });

    it('treats text that is not JSON as no save', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, '{not json');

        expect(loadSave(store)).toBeNull();
    });

    it('ignores a save from a newer version of the game', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), version: 2 }));

        expect(loadSave(store)).toBeNull();
    });

    it('loads a save from before the passport went away, without its stamps', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), stamps: { soco: true }, bestScores: { soco: 5 }, tips: 250 }));

        expect(loadSave(store)).toEqual({ ...newSave(), bestScores: { soco: 5 }, tips: 250 });
    });

    it('loads a save from before rent with no weeks paid and rent due at the end of the coming Sunday, and the letter unread', () => {
        const store = memoryStore();
        const { rentDueMinutes: _rentDueMinutes, weeksPaid: _weeksPaid, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify({ ...oldSave, dayMinutes: 3 * 1440 + 600, tips: 250 }));

        expect(loadSave(store)).toMatchObject({ tips: 250, dayMinutes: 3 * 1440 + 600, rentDueMinutes: 9 * 1440, weeksPaid: 0, letterRead: false });
    });

    it('gives a save from before rent at least 5 days of notice', () => {
        const store = memoryStore();
        const { rentDueMinutes: _rentDueMinutes, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify({ ...oldSave, dayMinutes: 5 * 1440 }));

        expect(loadSave(store)?.rentDueMinutes).toBe(16 * 1440);
    });

    it('keeps the rent date and the weeks paid of a save that has them', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), dayMinutes: 10 * 1440, rentDueMinutes: 16 * 1440, weeksPaid: 2 }));

        expect(loadSave(store)).toMatchObject({ rentDueMinutes: 16 * 1440, weeksPaid: 2 });
    });

    it('replaces a broken count of weeks paid with 0', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), weeksPaid: -1.5 }));

        expect(loadSave(store)?.weeksPaid).toBe(0);
    });

    it('loads a save from before Character Select as the 11-year-old', () => {
        const store = memoryStore();
        const { character: _character, ...oldSave } = newSave('five');
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));

        expect(loadSave(store)?.character).toBe('eleven');
    });

    it('loads a save from before side games with no side-game scores', () => {
        const store = memoryStore();
        const { sideBests: _sideBests, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));

        expect(loadSave(store)?.sideBests).toEqual({});
    });

    it('starts an older save without a Coco\'s level at level 1, and keeps a saved level in range', () => {
        const store = memoryStore();
        const { candyLevel: _candyLevel, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));
        expect(loadSave(store)?.candyLevel).toBe(1);

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), candyLevel: 4 }));
        expect(loadSave(store)?.candyLevel).toBe(4);

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), candyLevel: 12 }));
        expect(loadSave(store)?.candyLevel).toBe(6);
    });

    it('keeps the perfect bags toward the next Coco\'s level, 0 for an old save and at most 4', () => {
        const store = memoryStore();
        const { candyPerfects: _candyPerfects, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));
        expect(loadSave(store)?.candyPerfects).toBe(0);

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), candyPerfects: 3 }));
        expect(loadSave(store)?.candyPerfects).toBe(3);

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), candyPerfects: 12 }));
        expect(loadSave(store)?.candyPerfects).toBe(4);
    });

    it('starts an older save without a Scoop Stack level at level 1, and keeps a saved level in range', () => {
        const store = memoryStore();
        const { scoopLevel: _scoopLevel, ...oldSave } = newSave();
        store.data.set(SAVE_KEY, JSON.stringify(oldSave));
        expect(loadSave(store)?.scoopLevel).toBe(1);

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), scoopLevel: 3 }));
        expect(loadSave(store)?.scoopLevel).toBe(3);

        store.data.set(SAVE_KEY, JSON.stringify({ ...newSave(), scoopLevel: 12 }));
        expect(loadSave(store)?.scoopLevel).toBe(5);
    });

    it('replaces broken values with the new-game defaults', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, JSON.stringify({
            version: 1, character: 'grandpa', tips: 'lots', dayMinutes: null, lastPosition: 'here', bestScores: { soco: 'high' },
            sideBests: { hedgeTrim: 'great', croquet: 50 }, jobs: 'all'
        }));

        const save = loadSave(store);

        expect(save).toEqual(newSave());
    });
});

describe('resetSave', () => {
    it('removes the save but keeps the settings', () => {
        const store = memoryStore();
        writeSave(newSave(), store);
        store.data.set(SETTINGS_KEY, '{"version":1,"sound":false}');

        resetSave(store);

        expect(hasSave(store)).toBe(false);
        expect(store.data.has(SETTINGS_KEY)).toBe(true);
    });
});

describe('when storage fails', () => {
    it('reports a failed write instead of crashing', () => {
        expect(writeSave(newSave(), memoryStore({ failWrites: true }))).toBe(false);
    });

    it('acts like an empty storage when there is no localStorage at all', () => {
        expect(hasSave(null)).toBe(false);
        expect(loadSave(null)).toBeNull();
        expect(writeSave(newSave(), null)).toBe(false);
        expect(() => resetSave(null)).not.toThrow();
    });
});
