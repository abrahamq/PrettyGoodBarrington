// Checks saving, loading, and resetting the player's progress.
import { describe, expect, it } from 'vitest';
import { SAVE_KEY, hasSave, loadSave, newSave, resetSave, writeSave } from '../src/state/save.ts';
import { SETTINGS_KEY } from '../src/state/settings.ts';
import { memoryStore } from './helpers/memoryStore.ts';

describe('newSave', () => {
    it('starts as the 11-year-old with no stamps, no tips, at 2:00 PM, at the map start point', () => {
        expect(newSave()).toEqual({
            version: 1,
            character: 'eleven',
            stamps: {
                soco: false, gbeats: false, mahaiwe: false, baba: false,
                triplex: false, coop: false, cocos: false, riverwalk: false, steam: false
            },
            bestScores: {},
            sideBests: {},
            tips: 0,
            dayMinutes: 840,
            candyLevel: 1,
            scoopLevel: 1,
            lastPosition: null
        });
    });

    it('starts as the boy picked on Character Select', () => {
        expect(newSave('five').character).toBe('five');
    });
});

describe('writeSave and loadSave', () => {
    it('has no save in empty storage', () => {
        const store = memoryStore();

        expect(hasSave(store)).toBe(false);
        expect(loadSave(store)).toBeNull();
    });

    it('loads back exactly what was written', () => {
        const store = memoryStore();
        const save = newSave();
        save.stamps.soco = true;
        save.bestScores.soco = 5;
        save.sideBests.hedgeTrim = 1234;
        save.tips = 12;
        save.dayMinutes = 900;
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

    it('fills in missing stamps and drops stamps for unknown stops', () => {
        const store = memoryStore();
        store.data.set(SAVE_KEY, JSON.stringify({ version: 1, stamps: { soco: true, pizzaPlanet: true } }));

        const save = loadSave(store);

        expect(save?.stamps.soco).toBe(true);
        expect(save?.stamps.mahaiwe).toBe(false);
        expect(save?.stamps).not.toHaveProperty('pizzaPlanet');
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
            sideBests: { hedgeTrim: 'great', croquet: 50 }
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
