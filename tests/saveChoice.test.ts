// Checks which save wins at log-in: the one on this device, the one in the account, or the player's pick.
import { describe, expect, it } from 'vitest';
import { chooseSave } from '../src/logic/saveChoice.ts';
import { newSave, parseSave } from '../src/state/save.ts';

describe('chooseSave', () => {
    it('does nothing when neither side has a save', () => {
        expect(chooseSave(null, null)).toBe('none');
    });

    it('sends up a guest save when the account has none', () => {
        expect(chooseSave(newSave(), null)).toBe('useDevice');
    });

    it('takes the account save on a device with none', () => {
        expect(chooseSave(null, newSave())).toBe('useAccount');
    });

    it('does nothing when both are the same, even with the keys in another order', () => {
        const device = { ...newSave('five'), tips: 250 };
        const account = parseSave(Object.fromEntries(Object.entries(device).reverse()));

        expect(chooseSave(device, account)).toBe('none');
    });

    it('asks the player when the two differ', () => {
        expect(chooseSave({ ...newSave(), tips: 250 }, newSave())).toBe('ask');
        expect(chooseSave(newSave(), { ...newSave(), stamps: { ...newSave().stamps, soco: true } })).toBe('ask');
    });
});

describe('parseSave', () => {
    it('reads a save that came from the server', () => {
        const save = { ...newSave('fifteen'), tips: 1250 };

        expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
    });

    it('refuses a save from another version, and things that are not saves', () => {
        expect(parseSave({ ...newSave(), version: 2 })).toBeNull();
        expect(parseSave(null)).toBeNull();
        expect(parseSave('save')).toBeNull();
    });
});
